import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomUUID } from "node:crypto";
import { Binary } from "mongodb";
import type { Router, Request } from "express";
import { z } from "zod";
import { bad, conflict, missing } from "../common/errors/app-error.js";
import { parse } from "../common/middleware/validate-request.js";
import { reply } from "../common/utils/reply.js";
import type { ServerConfig } from "../config/env.js";
import type { Database } from "../config/database.js";
import { validFile } from "../modules/expenses/expense-receipts.service.js";

const upload = z.strictObject({
  name: z.string().trim().min(1).max(200).regex(/^[^\x00-\x1f/\\]+$/),
  category: z.enum(["Employment Agreement", "Identity Verification", "Tax Documents", "Certificates"]),
  mime: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
  data: z.string().max(6990508).regex(/^[A-Za-z0-9+/]+={0,2}$/),
});
export type DocumentInfo = Omit<z.output<typeof upload>, "data"> & {
  id: string; size: number; verified: boolean; verifiedBy?: string; verifiedOn?: string;
};
type FileRecord = { _id: string; org: string; employee: string; bytes: Binary; nonce: Binary; tag: Binary };
export const proofInput = upload.omit({ category: true }).extend({ mime: z.enum(["application/pdf","image/jpeg","image/png"]) });
export function hrFiles(db: Database, config: ServerConfig) {
  const files = db.db.collection<FileRecord>("hrDocumentFiles");
  const key = (org: string) => Buffer.from(hkdfSync("sha256", Buffer.from(config.OTP_SECRET, "hex"), org, "hr-documents-v1", 32));
  const aad = (ref: { org: string; employee: string; _id: string }) => Buffer.from(JSON.stringify([ref.org, ref.employee, ref._id]));
  async function store(ref: { _id: string; org: string; employee: string }, bytes: Buffer) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key(ref.org), nonce);
    cipher.setAAD(aad(ref));
    await files.insertOne({ ...ref, nonce: new Binary(nonce), bytes: new Binary(Buffer.concat([cipher.update(bytes), cipher.final()])), tag: new Binary(cipher.getAuthTag()) });
  }
  async function load(ref: { _id: string; org: string; employee: string }) {
    const file = await files.findOne(ref);
    if (!file) throw missing();
    const cipher = createDecipheriv("aes-256-gcm", key(file.org), file.nonce.value());
    cipher.setAAD(aad(file));
    cipher.setAuthTag(file.tag.value());
    return Buffer.concat([cipher.update(file.bytes.value()), cipher.final()]);
  }
  return { files, store, load };
}
export function mountDocuments(router: Router, employeePath: string, db: Database, config: ServerConfig) {
  const path = employeePath + "/documents";
  const { files, store, load } = hrFiles(db, config);
  const target = (req: Request) => {
    const member = req.workspace.members.find(row => String(row.id) === req.params.id);
    if (!member) throw missing();
    return member;
  };
  router.post(path, async (req, res) => {
    const member = target(req);
    const { data, ...info } = parse(upload, req.body);
    const bytes = Buffer.from(data, "base64");
    if (bytes.length > 5 * 1024 ** 2 || !validFile(bytes, info.mime)) throw bad("Choose a valid PDF or image up to 5 MB.");
    const docs = member.hrDocuments ?? [];
    if (docs.reduce((n, doc) => n + doc.size, bytes.length) > 500 * 1024 ** 2) throw bad("Employee storage limit reached.");
    const id = randomUUID();
    const ref = { _id: id, org: req.workspace._id, employee: String(member.id) };
    await store(ref, bytes);
    const result = await db.workspaces.updateOne({ _id: ref.org, version: req.workspace.version, "members.id": member.id },
      { $set: { "members.$.hrDocuments": [...docs, { ...info, id, size: bytes.length, verified: false }] }, $inc: { version: 1 } });
    if (!result.modifiedCount) {
      await files.deleteOne(ref);
      throw conflict("Employee changed. Retry the upload.");
    }
    reply(res, { id });
  });
  router.get(path + "/:document", async (req, res) => {
    const member = target(req);
    const doc = member.hrDocuments?.find(row => row.id === req.params.document);
    if (!doc) throw missing();
    const bytes = await load({ _id: doc.id, org: req.workspace._id, employee: String(member.id) });
    res.set("Cache-Control", "private, no-store").attachment(doc.name).type(doc.mime).send(bytes);
  });
  router.delete(path + "/:document", async (req, res) => {
    const member = target(req);
    const doc = member.hrDocuments?.find(row => row.id === req.params.document);
    if (!doc) throw missing();
    const org = req.workspace._id;
    const result = await db.workspaces.updateOne(
      { _id: org, version: req.workspace.version, "members.id": member.id },
      { $set: { "members.$.hrDocuments": member.hrDocuments!.filter(row => row.id !== doc.id) }, $inc: { version: 1 } },
    );
    if (!result.modifiedCount) throw conflict("Employee changed. Retry deletion.");
    await files.deleteOne({ _id: doc.id, org, employee: String(member.id) });
    reply(res, { deleted: true });
  });
  router.patch(path + "/:document", async (req, res) => {
    const member = target(req);
    const { verified } = parse(z.strictObject({ verified: z.boolean() }), req.body);
    const doc = member.hrDocuments?.find(row => row.id === req.params.document);
    if (!doc) throw missing();
    doc.verified = verified;
    doc.verifiedBy = verified ? req.member.name : undefined;
    doc.verifiedOn = verified ? new Date().toISOString() : undefined;
    const result = await db.workspaces.updateOne({ _id: req.workspace._id, version: req.workspace.version, "members.id": member.id },
      { $set: { "members.$.hrDocuments": member.hrDocuments }, $inc: { version: 1 } });
    if (!result.modifiedCount) throw conflict("Employee changed. Retry verification.");
    reply(res, { saved: true });
  });
}

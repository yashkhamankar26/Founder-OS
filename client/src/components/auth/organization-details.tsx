"use client";

import {
  ArrowLeft, ArrowRight, Briefcase, Buildings, CaretDown, Clock, Globe,
  ImageSquare, MapPin, Stack, Users, type Icon,
} from "@phosphor-icons/react";
import { IN, US, GB, CA, AU, AE, DE, SG } from "country-flag-icons/react/3x2";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { useImageUpload } from "@/hooks/use-image-upload";
import { api, ApiError, errorMessage } from "@/lib/api";

const businessTypes = ["Sole Proprietorship", "Partnership", "Limited Liability Partnership", "Private Limited Company", "Public Limited Company", "Nonprofit", "Other"];
const industries = ["Technology", "Financial Services", "Retail & E-commerce", "Manufacturing", "Professional Services", "Healthcare", "Education", "Media & Entertainment", "Real Estate", "Other"];
const sizes = ["1–10 employees", "11–50 employees", "51–200 employees", "201–500 employees", "501–1,000 employees", "1,001+ employees"];
const countries = [
  { value: "IN", label: "India", Flag: IN },
  { value: "AU", label: "Australia", Flag: AU },
  { value: "CA", label: "Canada", Flag: CA },
  { value: "DE", label: "Germany", Flag: DE },
  { value: "SG", label: "Singapore", Flag: SG },
  { value: "AE", label: "United Arab Emirates", Flag: AE },
  { value: "GB", label: "United Kingdom", Flag: GB },
  { value: "US", label: "United States", Flag: US },
  { value: "ZZ", label: "Other country or region" },
];
const timeZones = [
  { value: "Asia/Kolkata", label: "(GMT+05:30) India Standard Time (IST)" },
  { value: "Europe/London", label: "London" },
  { value: "Europe/Berlin", label: "Berlin" },
  { value: "America/New_York", label: "Eastern Time (New York)" },
  { value: "America/Chicago", label: "Central Time (Chicago)" },
  { value: "America/Denver", label: "Mountain Time (Denver)" },
  { value: "America/Los_Angeles", label: "Pacific Time (Los Angeles)" },
  { value: "America/Toronto", label: "Toronto" },
  { value: "America/Sao_Paulo", label: "São Paulo" },
  { value: "Asia/Dubai", label: "Dubai" },
  { value: "Asia/Singapore", label: "Singapore" },
  { value: "Asia/Tokyo", label: "Tokyo" },
  { value: "Australia/Sydney", label: "Sydney" },
  { value: "Pacific/Auckland", label: "Auckland" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)" },
];
const logoTypes = ["image/png", "image/jpeg", "image/svg+xml"];
const control = "h-[45px] w-full min-w-0 rounded-[11px] border border-[#373837] bg-[#1d1e1d] text-[17px] text-white placeholder:text-[#c9cac8] focus:border-[#29ca94] focus:outline-none focus:ring-1 focus:ring-[#29ca94]";
const backButton = "inline-flex min-h-[54px] items-center justify-center gap-3 rounded-[12px] border border-[#353635] px-[30px] text-[19px] font-medium hover:bg-white/[.05] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";

function FieldLabel({ htmlFor, children, required }: { htmlFor: string; children: ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-[7px] block text-[18px] font-medium leading-[22px]">
      {children}{required && <span aria-hidden="true" className="text-[#fb7869]"> *</span>}
    </label>
  );
}

function FieldIcon({ icon: IconComponent }: { icon: Icon }) {
  return <IconComponent aria-hidden="true" size={24} className="pointer-events-none absolute left-[18px] top-1/2 -translate-y-1/2 text-[#ededed]" />;
}

function SelectField({ name, label, icon, placeholder, options, value, onChange, prefix, compact = false }: {
  name: string;
  label: string;
  icon: Icon;
  placeholder?: string;
  options: readonly (string | { value: string; label: string })[];
  value?: string;
  onChange?: (value: string) => void;
  prefix?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className="min-w-0">
      <FieldLabel htmlFor={name} required>{label}</FieldLabel>
      <div className="relative">
        <FieldIcon icon={icon} />
        {prefix && <span className="pointer-events-none absolute left-[61px] top-1/2 -translate-y-1/2">{prefix}</span>}
        <select
          id={name}
          name={name}
          required
          value={value}
          defaultValue={value === undefined ? "" : undefined}
          onChange={onChange ? (event) => onChange(event.target.value) : undefined}
          className={`${control} appearance-none pr-[39px] [color-scheme:dark] invalid:text-[#cccdcb] ${prefix ? "pl-[94px]" : "pl-[60px]"} ${compact ? "max-sm:text-[14px]" : ""}`}
        >
          {placeholder && <option value="" disabled>{placeholder}</option>}
          {options.map((item) => typeof item === "string"
            ? <option key={item} value={item}>{item}</option>
            : <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <CaretDown aria-hidden="true" size={18} className="pointer-events-none absolute right-[15px] top-1/2 -translate-y-1/2" />
      </div>
    </div>
  );
}

async function prepareLogo(data: string, file: File) {
  if (file.type !== "image/svg+xml") return data;
  // Rasterize SVG uploads so workspace branding is always served as an image.
  const image = new window.Image();
  image.src = data;
  await image.decode();
  const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = Math.min(1, 512 / longestSide);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image conversion is unavailable.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

export default function OrganizationDetails() {
  const router = useRouter();
  const [country, setCountry] = useState("IN");
  const [timeZone, setTimeZone] = useState("Asia/Kolkata");
  const [logo, setLogo] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const { uploadImage, isReading } = useImageUpload((value, file) => {
    setLogo(value);
    setFileName(file.name);
    setError("");
  }, setError, { label: "organization logo", acceptedTypes: logoTypes, prepareImage: prepareLogo });
  const Flag = countries.find(({ value }) => value === country)?.Flag;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || isReading) return;
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    setSaving(true);
    setError("");
    try {
      await api("/auth/organization-setup", "POST", {
        company: value("company"), businessType: value("businessType"), industry: value("industry"),
        organizationSize: value("organizationSize"), country, timeZone,
        domain: value("domain").toLowerCase(), logo: logo || null,
      });
      router.replace("/login");
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) router.replace("/login");
      else setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#0f1010] text-[#f6f7f6] lg:grid lg:grid-cols-[40%_60%]">
      <aside className="relative flex flex-col justify-between overflow-hidden px-6 pb-5 pt-6 sm:px-[38px] lg:pb-[71px]">
        <div className="relative z-10 flex items-center gap-4">
          <svg aria-hidden="true" viewBox="0 0 42 48" className="h-[52px] w-[43px] shrink-0 text-[#20c990]" fill="currentColor">
            <path d="M2 4.5 13 1v12H2zM16 1h23v11H16zM2 16h11v11H2zM16 15h23v11H16zM2 28h11v17L2 48zM16 29h11v11H16z" />
          </svg>
          <div>
            <p className="text-[27px] font-semibold leading-[31px] tracking-[-.035em] text-white">Founder OS</p>
            <p className="mt-0.5 text-[17px] leading-[23px] text-[#cbcecb]">Build · Track · Grow</p>
          </div>
        </div>
        <Image
          src="/onboarding-grid.webp"
          alt=""
          width={1024}
          height={1024}
          sizes="40vw"
          className="pointer-events-none absolute inset-x-0 top-[8%] hidden h-[76%] w-full select-none object-fill [mask-image:radial-gradient(ellipse_at_center,black_52%,transparent_86%)] lg:block"
          unoptimized
        />
        <figure className="relative z-10 hidden max-w-[565px] lg:block">
          <blockquote className="text-[21px] leading-[28px] tracking-[-.02em]">
            “Founder OS gives us complete clarity on our monthly burn, runway, and overdue invoices in one place.”
          </blockquote>
          <figcaption className="mt-3 text-[17px] leading-6 text-[#cbcecb]">— Rahul Sharma, Founder at TechNova Solutions</figcaption>
        </figure>
      </aside>

      <section className="flex min-w-0 items-center px-4 pb-6 sm:px-[38px] lg:pb-[57px] lg:pl-0 lg:pr-8 lg:pt-[47px] xl:pr-[46px]">
        <div className="w-full min-w-0 rounded-[18px] border border-[#303230] bg-[#151615] p-5 shadow-[0_14px_35px_rgba(0,0,0,.2)] sm:p-[27px] sm:pr-[22px]">
          <header>
            <h1 className="text-[30px] font-semibold leading-[1.2] tracking-[-.035em] sm:text-[34px]">Organization Details</h1>
            <p className="mt-3 text-[18px] leading-7 text-[#c2c5c2] sm:text-[20px]">Tell us about your organization to set up your Founder OS workspace.</p>
          </header>

          <form onSubmit={submit} className="mt-8 sm:px-[3px]">
            <div className="grid gap-x-[36px] gap-y-[24px] sm:grid-cols-[minmax(0,1.04fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <FieldLabel htmlFor="company" required>Organization Name</FieldLabel>
                <div className="relative">
                  <FieldIcon icon={Buildings} />
                  <input id="company" name="company" className={`${control} pl-[60px] pr-4`} autoComplete="organization" required maxLength={200} placeholder="e.g. TechNova Solutions" />
                </div>
              </div>
              <SelectField name="businessType" label="Business Type" icon={Briefcase} placeholder="Select business type" options={businessTypes} />
              <SelectField name="industry" label="Industry" icon={Stack} placeholder="Select industry" options={industries} />
              <SelectField name="organizationSize" label="Organization Size" icon={Users} placeholder="Select team size" options={sizes} />
              <SelectField name="country" label="Country" icon={MapPin} options={countries} value={country} onChange={setCountry}
                prefix={Flag && <Flag aria-hidden="true" className="h-4 w-6 rounded-[2px]" />} />
              <SelectField name="timeZone" label="Time Zone" icon={Clock} options={timeZones} value={timeZone} onChange={setTimeZone} compact />
            </div>

            <div className="mt-[24px]">
              <FieldLabel htmlFor="domain">Organization Domain <span className="font-normal text-[#c2c5c2]">(Optional)</span></FieldLabel>
              <div className="relative">
                <FieldIcon icon={Globe} />
                <input id="domain" name="domain" className={`${control} pl-[60px] pr-4`} inputMode="url" maxLength={253} placeholder="e.g. technova.com" aria-describedby="domain-help" />
              </div>
              <p id="domain-help" className="mt-2.5 text-[16px] leading-5 text-[#c2c5c2]">Helps with team invites and a more personalized workspace.</p>
            </div>

            <div className="mt-[26px]">
              <FieldLabel htmlFor="organization-logo">Organization Logo <span className="font-normal text-[#c2c5c2]">(Optional)</span></FieldLabel>
              <label className="flex min-h-[100px] cursor-pointer items-center gap-4 rounded-[13px] border border-dashed border-[#444744] px-3 py-[15px] focus-within:border-[#29ca94] sm:gap-[18px] sm:px-[23px]">
                <span className="grid h-[68px] w-[68px] shrink-0 place-items-center overflow-hidden rounded-[13px] border border-[#333533] bg-[#252625] sm:w-[86px]">
                  {logo ? <Image src={logo} alt="" width={68} height={68} unoptimized className="h-full w-full object-contain" /> : <ImageSquare aria-hidden="true" size={32} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[18px] font-medium leading-[23px]" title={fileName || undefined}>{fileName || "Upload logo"}</span>
                  <span id="logo-help" className="mt-1 block text-[15px] leading-5 text-[#bfc1bf]">PNG, JPG or SVG (Max 2 MB)</span>
                </span>
                <span aria-hidden="true" className="shrink-0 rounded-[11px] border border-[#373837] bg-[#202120] px-2.5 py-2.5 text-[14px] sm:px-[14px] sm:text-[16px]">Choose File</span>
                <input id="organization-logo" type="file" accept={logoTypes.join(",")} onChange={uploadImage} aria-describedby="logo-help" className="sr-only" />
              </label>
            </div>

            {error && <p role="alert" className="mt-4 text-[15px] text-[#ffa99e]">{error}</p>}
            <div className="mt-8 flex flex-wrap justify-end gap-[18px] sm:mt-[58px]">
              <Link href="/verify-email?setup=1" className={backButton}><ArrowLeft aria-hidden="true" size={22} />Back</Link>
              <button
                type="submit"
                disabled={saving || isReading}
                className="inline-flex min-h-[54px] items-center justify-center gap-3 rounded-[12px] bg-[#11be87] px-[30px] text-[19px] font-medium text-white hover:bg-[#17ca91] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Continue"}<ArrowRight aria-hidden="true" size={22} />
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}

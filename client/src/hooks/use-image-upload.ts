import { useEffect, useRef, useState, type ChangeEvent } from "react";

export function useImageUpload(
  onImage: (image: string, file: File) => void,
  onError: (message: string) => void,
  { label = "profile photo", acceptedTypes, prepareImage }: {
    label?: string;
    acceptedTypes?: readonly string[];
    prepareImage?: (image: string, file: File) => Promise<string>;
  } = {},
) {
  const reader = useRef<FileReader | null>(null);
  const [isReading, setIsReading] = useState(false);

  useEffect(() => () => {
    const activeReader = reader.current;
    reader.current = null;
    activeReader?.abort();
  }, []);

  function cancelUpload() {
    const activeReader = reader.current;
    reader.current = null;
    activeReader?.abort();
    setIsReading(false);
  }

  function uploadImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    event.currentTarget.value = "";
    cancelUpload();

    const supported = acceptedTypes ? acceptedTypes.includes(file.type) : file.type.startsWith("image/");
    if (!supported) {
      onError(`Choose a supported image file for your ${label}.`);
      return;
    }
    if (file.size > 2_000_000) {
      onError(`Choose a ${label} that is 2 MB or smaller.`);
      return;
    }

    const nextReader = new FileReader();
    reader.current = nextReader;
    setIsReading(true);
    nextReader.onloadend = async () => {
      if (reader.current !== nextReader) return;
      try {
        if (typeof nextReader.result !== "string") throw new Error("Invalid image data.");
        const image = prepareImage ? await prepareImage(nextReader.result, file) : nextReader.result;
        if (reader.current === nextReader) onImage(image, file);
      } catch {
        if (reader.current === nextReader) onError(`The ${label} could not be read.`);
      } finally {
        if (reader.current === nextReader) {
          reader.current = null;
          setIsReading(false);
        }
      }
    };
    nextReader.readAsDataURL(file);
  }

  return { uploadImage, isReading, cancelUpload };
}

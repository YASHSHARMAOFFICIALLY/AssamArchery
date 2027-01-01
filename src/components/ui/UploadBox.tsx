"use client";

import { ImageUp } from "lucide-react";
import { useState } from "react";
import type { ChangeEvent, ComponentProps } from "react";
import { labelStyle, requiredMark } from "@/components/ui/Input";
import { shrinkImage } from "@/lib/shrink-image";
import { cn } from "@/lib/utils";

type UploadBoxProps = Omit<ComponentProps<"input">, "type"> & {
  id: string;
  label: string;
  /** The accepted kinds of file, in words. */
  formats: string;
  isMarked: boolean;
};

/** A dashed box. The real file input lies over it, so clicking and dropping a file both work. */
export function UploadBox({ id, label, formats, isMarked, ...props }: UploadBoxProps) {
  const [fileName, setFileName] = useState("");

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFileName(file?.name ?? "");
    // Starts now, while the person answers the next question. Sending the form uses the result.
    if (file) void shrinkImage(file);
  }

  return (
    <div className="max-w-[300px]">
      <label htmlFor={id} className={cn(labelStyle, isMarked && requiredMark)}>
        {label}
      </label>
      <div className="relative flex h-[150px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-upload px-4 text-center text-upload transition-colors duration-300 hover:bg-upload/5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-upload">
        <ImageUp aria-hidden strokeWidth={1.5} className="size-[50px] shrink-0" />
        <span className="mt-1 line-clamp-3 text-sm/[21px] wrap-anywhere">
          {fileName || `Upload ${label} (${formats})`}
        </span>
        <input
          id={id}
          type="file"
          onChange={handleChange}
          className="absolute inset-0 cursor-pointer opacity-0"
          {...props}
        />
      </div>
    </div>
  );
}

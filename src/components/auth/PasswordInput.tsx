"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import type { ComponentProps } from "react";
import { Input } from "@/components/ui/Input";

/** Password field with a button that shows or hides the text. */
export function PasswordInput(props: Omit<ComponentProps<typeof Input>, "type">) {
  const [isShown, setIsShown] = useState(false);
  const EyeIcon = isShown ? EyeOff : Eye;

  return (
    <div className="relative">
      <Input {...props} type={isShown ? "text" : "password"} />
      <button
        type="button"
        aria-label={isShown ? "Hide password" : "Show password"}
        onClick={() => setIsShown(!isShown)}
        className="absolute right-0 bottom-0 grid size-10 place-items-center text-muted hover:text-ink"
      >
        <EyeIcon aria-hidden className="size-4" />
      </button>
    </div>
  );
}

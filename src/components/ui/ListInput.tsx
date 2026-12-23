"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import type { ComponentProps } from "react";
import { boxStyle, Input } from "@/components/ui/Input";
import { MAX_LIST_ANSWERS } from "@/lib/registration";

const roundButton = "grid size-10 shrink-0 place-items-center rounded-full transition-transform hover:scale-105";

/** A text field with a plus button that adds another one with the same name. */
export function ListInput({ label, name, ...props }: ComponentProps<typeof Input>) {
  const [extraIds, setExtraIds] = useState<number[]>([]);
  const isFull = extraIds.length + 1 >= MAX_LIST_ANSWERS;

  function addAnswer() {
    const lastId = extraIds.at(-1) ?? 0;
    setExtraIds([...extraIds, lastId + 1]);
  }

  return (
    <div className="grid gap-2">
      <div className="flex items-end gap-2">
        <div className="grow">
          <Input label={label} name={name} {...props} />
        </div>
        <button
          type="button"
          aria-label={`Add another: ${label}`}
          disabled={isFull}
          onClick={addAnswer}
          className={`${roundButton} bg-add text-ink disabled:opacity-50`}
        >
          <Plus aria-hidden className="size-5" />
        </button>
      </div>
      {extraIds.map((extraId) => (
        <div key={extraId} className="flex gap-2">
          <input name={name} aria-label={`${label}, another`} maxLength={props.maxLength} className={boxStyle} />
          <button
            type="button"
            aria-label={`Remove: ${label}`}
            onClick={() => setExtraIds(extraIds.filter((id) => id !== extraId))}
            className={`${roundButton} bg-brand-red text-white`}
          >
            <Minus aria-hidden className="size-5" />
          </button>
        </div>
      ))}
    </div>
  );
}

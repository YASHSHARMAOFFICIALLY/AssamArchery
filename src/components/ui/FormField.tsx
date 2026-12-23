import { Caret } from "@/components/ui/Caret";
import { boxStyle, Input, labelStyle, requiredMark } from "@/components/ui/Input";
import { ListInput } from "@/components/ui/ListInput";
import { UploadBox } from "@/components/ui/UploadBox";
import { MAX_LIST_LENGTH } from "@/lib/registration";
import type { Field } from "@/lib/registration";
import { cn } from "@/lib/utils";

const inputProps = {
  text: { type: "text", maxLength: 150 },
  phone: { type: "tel", inputMode: "numeric", pattern: "[6-9][0-9]{9}", maxLength: 10, title: "10 digit mobile number" },
  email: { type: "email", maxLength: 150 },
  number: { type: "text", inputMode: "numeric", pattern: "[0-9]{1,6}", maxLength: 6, title: "A whole number" },
  link: { type: "text", maxLength: 150 },
  date: { type: "date", min: "1900-01-01" },
  anyDate: { type: "date", min: "1900-01-01" },
  year: { type: "text", inputMode: "numeric", pattern: "(19|20)[0-9]{2}", maxLength: 4, placeholder: "YYYY", title: "Year, for example 2015" },
  pin: { type: "text", inputMode: "numeric", pattern: "[1-9][0-9]{5}", maxLength: 6, title: "6 digit PIN code" },
  digits4: { type: "text", pattern: "[A-Za-z0-9]{4}", maxLength: 4, title: "Last 4 characters" },
} as const;

const uploadProps = {
  image: { accept: "image/jpeg,image/png,image/webp", formats: "Jpg, Jpeg, Png, Webp" },
  document: { accept: "image/jpeg,image/png,image/webp,application/pdf", formats: "Jpg, Jpeg, Png, Webp, Pdf" },
} as const;

/** The name under which a form sends the optional files to remove. */
export const REMOVED_FILES = "removedFiles";

/** Kinds whose empty box says what to type. The others have a format of their own. */
const kindsWithPlaceholder = ["text", "phone", "email", "pin"];

type FormFieldProps = {
  field: Field;
  /** The answer to change, if there is one. */
  value?: string | string[];
  /** Needed when two forms with the same questions can be open together. */
  idPrefix?: string;
};

/** One question of a form, drawn to match its kind. */
export function FormField({ field, value = "", idPrefix = "" }: FormFieldProps) {
  const { name, label, kind, options = [], hint } = field;
  const id = idPrefix + name;
  const isRequired = !field.isOptional;
  const labelClass = cn(labelStyle, isRequired && requiredMark);
  const hintId = hint ? `${id}-hint` : undefined;
  const hintText = hint && (
    <p id={hintId} className="mt-1 text-xs/[18px] text-body">
      {hint}
    </p>
  );

  if (kind === "checks") {
    return (
      <fieldset className="md:col-span-2">
        <legend className={labelClass}>{label}</legend>
        <div className="flex flex-wrap gap-x-5">
          {options.map((option) => (
            <label key={option} className="flex min-h-10 items-center gap-2 text-sm text-ink">
              <input type="checkbox" name={name} value={option} defaultChecked={value.includes(option)} className="size-4 accent-primary" />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  if (kind === "select" || kind === "textarea") {
    return (
      <div className={kind === "textarea" ? "md:col-span-2" : undefined}>
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
        {kind === "select" ? (
          <div className="relative">
            <select
              id={id}
              name={name}
              required={isRequired}
              defaultValue={value}
              className={`${boxStyle} appearance-none pr-10`}
            >
              <option value="" disabled={isRequired}>
                Select
              </option>
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <Caret className="pointer-events-none absolute top-2 right-2 size-6" />
          </div>
        ) : (
          <textarea id={id} name={name} required={isRequired} rows={field.maxLength ? 10 : 3} maxLength={field.maxLength ?? 1000} defaultValue={value} className={cn(boxStyle, "h-auto! py-2.5")} />
        )}
        {hintText}
      </div>
    );
  }
  if (kind === "image" || kind === "document") {
    return (
      <div>
        <UploadBox
          id={id}
          name={name}
          label={label}
          isMarked={isRequired}
          // A saved file stays until a new one is chosen.
          required={isRequired && !value}
          aria-describedby={hintId}
          {...uploadProps[kind]}
        />
        {hintText}
        {field.isOptional && value && (
          <label className="mt-1 flex min-h-10 items-center gap-2 text-sm text-ink">
            <input type="checkbox" name={REMOVED_FILES} value={name} className="size-4 accent-primary" />
            Remove the saved file
          </label>
        )}
      </div>
    );
  }
  const TextInput = field.isList ? ListInput : Input;
  return (
    <div>
      <TextInput
        id={id}
        name={name}
        label={label}
        isMarked
        required={isRequired}
        defaultValue={value}
        placeholder={kindsWithPlaceholder.includes(kind) ? `Enter ${label}` : undefined}
        aria-describedby={hintId}
        {...inputProps[kind]}
        // Saved answers of a list arrive as one long text.
        {...(field.isList && value && { maxLength: MAX_LIST_LENGTH })}
      />
      {hintText}
    </div>
  );
}

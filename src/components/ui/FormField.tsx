import { Input } from "@/components/ui/Input";
import type { Field } from "@/lib/registration";

const boxStyle = "w-full rounded-lg border border-line bg-card px-3 text-base text-ink md:text-sm";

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
  image: { type: "file", accept: "image/jpeg,image/png,image/webp" },
  document: { type: "file", accept: "image/jpeg,image/png,image/webp,application/pdf" },
} as const;

/** One question of a form, drawn to match its kind. */
export function FormField({ field, value = "" }: { field: Field; /** The answer to change, if there is one. */ value?: string | string[] }) {
  const { name, kind, options = [], isOptional, hint } = field;
  const label = isOptional ? `${field.label} (optional)` : field.label;
  const isRequired = !isOptional;
  const hintId = hint ? `${name}-hint` : undefined;
  const hintText = hint && (
    <p id={hintId} className="mt-1 text-xs/[18px] text-body">
      {hint}
    </p>
  );

  if (kind === "checks") {
    return (
      <fieldset className="md:col-span-2">
        <legend className="mb-1.5 text-sm font-medium text-ink">{label}</legend>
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
        <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
        {kind === "select" ? (
          <select id={name} name={name} required={isRequired} defaultValue={value} className={`${boxStyle} h-11`}>
            <option value="" disabled>
              Select
            </option>
            {options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        ) : (
          <textarea id={name} name={name} required={isRequired} rows={field.maxLength ? 10 : 3} maxLength={field.maxLength ?? 1000} defaultValue={value} className={`${boxStyle} py-2`} />
        )}
        {hintText}
      </div>
    );
  }
  const isFileInput = kind === "image" || kind === "document";
  return (
    <div>
      <Input
        id={name}
        name={name}
        label={label}
        // A saved file stays until a new one is chosen.
        required={isRequired && !(isFileInput && value)}
        defaultValue={isFileInput ? undefined : value}
        aria-describedby={hintId}
        {...inputProps[kind]}
        {...(isFileInput && { className: `${boxStyle} h-11 py-2 file:mr-3 file:font-semibold file:text-primary` })}
      />
      {hintText}
    </div>
  );
}

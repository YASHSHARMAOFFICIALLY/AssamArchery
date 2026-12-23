"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ConfirmButton } from "@/components/account/ConfirmButton";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { FormField, REMOVED_FILES } from "@/components/ui/FormField";
import { getJson, postForm, postJson } from "@/lib/api";
import { contentKinds, readContentForm } from "@/lib/content";
import type { ContentItem, ContentKind } from "@/lib/content";
import { isFile } from "@/lib/registration";
import { shrinkImage } from "@/lib/shrink-image";

type ItemListProps = {
  kind: ContentKind;
  items: ContentItem[];
  onEdit: (item: ContentItem) => void;
  onDelete: (item: ContentItem) => void;
};

function ItemList({ kind, items, onEdit, onDelete }: ItemListProps) {
  const { fields } = readContentForm(kind);
  const texts = fields.filter((field) => !isFile(field));
  if (items.length === 0) return <p className="text-sm text-body">Nothing published yet.</p>;

  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const [name, ...details] = texts.map((field) => item[field.name]).filter(Boolean);
        return (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0 flex-1 basis-60 text-sm/[22px]">
              <p className="line-clamp-2 font-semibold wrap-anywhere text-ink">{name}</p>
              <p className="line-clamp-1 wrap-anywhere text-body">{details.join(", ")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionButton look="plain" aria-label={`Change ${name}`} onClick={() => onEdit(item)}>
                Change
              </ActionButton>
              <ConfirmButton
                label="Delete"
                confirmLabel="Yes, delete"
                subject={name}
                onConfirm={() => onDelete(item)}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Admins publish news, notices, events, documents and photos here. */
export function ContentPanel() {
  const [kind, setKind] = useState<ContentKind>("notice");
  const [items, setItems] = useState<ContentItem[] | null>(null);
  const [editing, setEditing] = useState<ContentItem | null>(null);
  // Changing the first number loads the list again, the second empties the form.
  const [listVersion, setListVersion] = useState(0);
  const [formVersion, setFormVersion] = useState(0);
  const [message, setMessage] = useState({ text: "", isError: false });
  const [isSaving, setIsSaving] = useState(false);
  const formTitle = useRef<HTMLHeadingElement>(null);
  const { label, note, fields } = readContentForm(kind);

  useEffect(() => {
    let isCurrent = true;
    getJson<{ items: ContentItem[] }>(`/api/content/items?kind=${kind}`).then(({ data, error }) => {
      if (!isCurrent) return;
      if (data) setItems(data.items);
      else setMessage({ text: error, isError: true });
    });
    return () => {
      isCurrent = false;
    };
  }, [kind, listVersion]);

  function changeKind(value: string) {
    setKind(value as ContentKind);
    setItems(null);
    setEditing(null);
    setMessage({ text: "", isError: false });
  }

  function showResult(error: string | undefined, success: string) {
    setMessage({ text: error ?? success, isError: Boolean(error) });
    // Also after an error: the item may have been changed by someone else.
    setListVersion((current) => current + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = new FormData(event.currentTarget);
    setIsSaving(true);
    const files: Record<string, File> = {};
    for (const { name } of fields.filter(isFile)) {
      const file = entries.get(name);
      if (file instanceof File && file.size > 0) files[name] = await shrinkImage(file);
      entries.delete(name);
    }
    const removedFiles = entries.getAll(REMOVED_FILES);
    // The version lets the server refuse if someone else changed the item since it was opened.
    const data = { ...Object.fromEntries(entries), removedFiles, kind, id: editing?.id, version: editing?.version };
    const { error } = await postForm("/api/content/items", data, files);
    setIsSaving(false);
    showResult(error, "Published. The website shows it within a minute.");
    if (error) return;
    setEditing(null);
    setFormVersion((current) => current + 1);
  }

  async function handleDelete(item: ContentItem) {
    const { error } = await postJson("/api/content/delete", { id: item.id });
    showResult(error, "Deleted. It leaves the website within a minute.");
    if (!error && editing?.id === item.id) setEditing(null);
  }

  function startEditing(item: ContentItem) {
    setEditing(item);
    formTitle.current?.scrollIntoView({ block: "center" });
  }

  return (
    <Panel title="Website content" note={note}>
      <label className="block max-w-md text-sm font-medium text-ink">
        What do you want to publish?
        <select
          value={kind}
          disabled={isSaving}
          onChange={(event) => changeKind(event.target.value)}
          className="mt-1.5 block h-11 w-full rounded-lg border border-line bg-card px-3 text-base md:text-sm"
        >
          {contentKinds.map((name) => (
            <option key={name} value={name}>
              {readContentForm(name).label}
            </option>
          ))}
        </select>
      </label>
      <form
        key={`${kind} ${editing?.id} ${editing?.version} ${formVersion}`}
        method="post"
        onSubmit={handleSubmit}
        className="mt-5 rounded-card bg-card-gray p-4"
      >
        <h3 ref={formTitle} className="mb-4 font-heading text-base font-semibold text-primary">
          {editing ? "Change" : "Add"}: {label}
        </h3>
        <div className="grid items-start gap-4 md:grid-cols-2">
          {fields.map((field) => (
            <FormField key={field.name} field={field} value={editing?.[field.name]} />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton type="submit" disabled={isSaving}>
            {isSaving ? "Publishing..." : "Publish"}
          </ActionButton>
          {editing && (
            <ActionButton look="plain" onClick={() => setEditing(null)}>
              Cancel
            </ActionButton>
          )}
        </div>
      </form>
      <Message {...message} />
      <h3 className="mt-2 mb-1 font-heading text-base font-semibold text-primary">On the website now</h3>
      {items && <ItemList kind={kind} items={items} onEdit={startEditing} onDelete={handleDelete} />}
    </Panel>
  );
}

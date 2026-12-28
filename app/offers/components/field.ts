export function fieldValue(event: { currentTarget: EventTarget | null }) {
  return (event.currentTarget as unknown as { value?: string }).value ?? "";
}

export function fieldChecked(event: { currentTarget: EventTarget | null }) {
  return Boolean(
    (event.currentTarget as unknown as { checked?: boolean }).checked,
  );
}

export function fieldValues(event: { currentTarget: EventTarget | null }) {
  return (
    (event.currentTarget as unknown as { values?: string[] }).values ?? []
  );
}

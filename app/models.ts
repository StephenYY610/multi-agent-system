export const DEFAULT_MODEL = "gpt-5.1";

export const ASTRA_MODELS = [
  { id: "gpt-6-astra", label: "Astra 6.0" },
  { id: "gpt-6.2-astra", label: "Astra 6.2" },
];

export function isAstraModel(model: string) {
  return ASTRA_MODELS.some(({ id }) => model === id || model.startsWith(id + "-"));
}

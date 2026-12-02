// Compartida entre los formularios, el servidor y el script de consola.
export const passwordRules = [
  { label: "Al menos 8 caracteres", test: (value) => [...value].length >= 8 },
  { label: "Una letra mayúscula", test: (value) => /\p{Lu}/u.test(value) },
  { label: "Una letra minúscula", test: (value) => /\p{Ll}/u.test(value) },
  { label: "Un número", test: (value) => /[0-9]/.test(value) },
  { label: "Un símbolo (por ejemplo, !, @ o #)", test: (value) => /[\p{P}\p{S}]/u.test(value) },
  { label: "Máximo 15 caracteres", test: (value) => [...value].length <= 15 },
];

/** @param {string} value */
export function passwordIssues(value) {
  return passwordRules.filter(({ test }) => !test(value)).map(({ label }) => label);
}

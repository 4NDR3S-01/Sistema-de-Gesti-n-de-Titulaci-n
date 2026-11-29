import { disabilityTypes, patArticulations } from "@/lib/pat-options";

/**
 * Normaliza la entrada del PAT antes de validarla. La app móvil envía JSON con
 * objetos y listas; el formulario web envía campos planos de FormData.
 */
export function proposalInput(input: Record<string, unknown>) {
  if (input.articulationDetails && typeof input.articulationDetails === "object") return input;
  const articulationDetails: Record<string, unknown> = {};
  for (const { value } of patArticulations) {
    const field = `articulation_${value}`;
    if (field in input) articulationDetails[value] = input[field];
  }
  return { ...input, articulationDetails };
}

export function personalInput(input: Record<string, unknown>) {
  if (Array.isArray(input.disabilities)) return input;
  const disabilities = disabilityTypes
    .filter((type) => `disability_${type}` in input)
    .map((type) => ({ type, degree: input[`disability_${type}`] }));
  return { ...input, disabilities };
}

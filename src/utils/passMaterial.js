// Dá objektu náhradní materiál pro jednu mapu (stíny, dohled, krytí před deštěm), ale jen když ho tam ještě nemá.
// Babylon jinak při každém přidělení zahodí připravené kreslení objektu a chystá ho celé znovu.
export function setPassMaterial(map, mesh, material) {
  if (map.renderPassIds.every((id) => mesh.getMaterialForRenderPass(id) === material)) return;
  map.setMaterialForRendering(mesh, material);
}

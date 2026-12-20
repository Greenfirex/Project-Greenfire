// Seznam bodů modelu, podle kterého myš pozná, na co ukazuje. Babylon ho dělá každé kopii zvlášť;
// tady se kopie zahodí, nebo ho kusy se stejným tvarem sdílejí, jinak by tvorové zabrali stovky MB.
const posed = new WeakMap();

export function dropPointCopy(mesh) {
  const info = mesh._internalAbstractMeshDataInfo;
  if (info) info._positions = null;
}

export function measurePosed(mesh) {
  const shared = posed.get(mesh.geometry);
  mesh.refreshBoundingInfo({ applySkeleton: true, updatePositionsArray: !shared });
  const info = mesh._internalAbstractMeshDataInfo;
  if (shared) info._positions = shared;
  else if (mesh.geometry && info._positions) posed.set(mesh.geometry, info._positions);
}

// Vyměření modelu z jeho bodů — kde má konce, úchop nebo hrot, když to z rozměrů nejde poznat (luk, šíp),
// a usazení modelu do rámu, ve kterém s ním počítá kód (počátek, směr nahoru a dopředu, měřítko).
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';

export function modelPoints(node) {
  node.computeWorldMatrix(true);
  const toNode = node.getWorldMatrix().clone().invert();
  const points = [];
  for (const mesh of node.getChildMeshes()) {
    const data = mesh.getVerticesData('position');
    if (!data) continue;
    mesh.computeWorldMatrix(true);
    const matrix = mesh.getWorldMatrix().multiply(toNode);
    for (let index = 0; index < data.length; index += 3) {
      points.push(Vector3.TransformCoordinates(new Vector3(data[index], data[index + 1], data[index + 2]), matrix));
    }
  }
  return points;
}

export function averageOf(points) {
  const sum = Vector3.Zero();
  for (const point of points) sum.addInPlace(point);
  return points.length ? sum.scaleInPlace(1 / points.length) : sum;
}

export function frameTurn(up, ahead) {
  const side = Vector3.Cross(up, ahead).normalize();
  const front = Vector3.Cross(side, up.normalizeToNew()).normalize();
  return Quaternion.Inverse(Quaternion.RotationQuaternionFromAxis(side, up.normalizeToNew(), front));
}

export function seatModel(holder, turn, origin, scale) {
  holder.rotationQuaternion = turn;
  holder.scaling.setAll(scale);
  holder.position = origin.applyRotationQuaternion(turn).scale(-scale);
  return (point) => point.applyRotationQuaternion(turn).scale(scale).add(holder.position);
}

// Seznam právě zapnutých objektů scény. Většina ostrova je vypnutá, protože je daleko nebo v jiném patře.
// Seznam se skládá znovu, jen když se něco zapne, vypne, přibude nebo zmizí, ne v každém snímku.
import { Node } from '@babylonjs/core/node';

let changes = 0;
const syncShown = Node.prototype._syncParentEnabledState;
Node.prototype._syncParentEnabledState = function syncAndCount() {
  changes += 1;
  syncShown.call(this);
};

export function shownMeshesOf(scene) {
  const shown = [];
  let seen = -1;
  const recount = () => { seen = -1; };
  scene.onNewMeshAddedObservable.add(recount);
  scene.onMeshRemovedObservable.add(recount);
  return () => {
    if (seen === changes) return shown;
    seen = changes;
    let count = 0;
    for (const mesh of scene.meshes) {
      if (mesh.isEnabled()) shown[count++] = mesh;
    }
    shown.length = count;
    return shown;
  };
}

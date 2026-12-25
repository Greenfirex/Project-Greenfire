// Část herní scény: úsporné zobrazení v editoru. Při velkém oddálení vypne drahé věci, které z dálky skoro nejsou vidět
// (odraz vody, stíny slunce, trávu, obklad útesů a liány), a zastaví tvory, kraby a ryby. Po přiblížení vše vrátí.
const SAVING_ZOOM_ON = 34;
const SAVING_ZOOM_OFF = 31;

export default {
  updateEditorSaving() {
    const limit = this.editorSaving ? SAVING_ZOOM_OFF : SAVING_ZOOM_ON;
    const saving = this.editor.active && this.cameraSystem.zoom > limit;
    if (saving === this.editorSaving) return;
    this.editorSaving = saving;
    this.s.animationTimeScale = saving ? 0 : 1;
    this.cliffDressSystem.setHidden(saving);
    this.caveDressSystem.setHidden(saving);
    this.boulderDressSystem.setHidden(saving);
    this.cliffVineSystem.setHidden(saving);
    this.applyGrassVisibility();
    this.applyReflections();
    this.refreshShadowReach(true);
  },

  applyGrassVisibility() {
    this.floraSystem.setHidden(this.decorHidden || this.editorSaving);
  },

  applyReflections() {
    this.waterSystem.setReflections(this.options.reflections && !this.editorSaving);
  },
};

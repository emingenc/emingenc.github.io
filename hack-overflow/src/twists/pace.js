export function setFree(room, foe) {
const { pace } = room.spec.foes[foe.id];
if (pace === undefined) delete foe.pace;
else foe.pace = pace;
}

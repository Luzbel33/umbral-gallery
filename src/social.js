import { joinMeeting } from "./meeting.js";
import { visitor } from "./avatar.js";

export async function joinVisitors(
  room,
  scene,
  position,
  yaw,
  onStatus,
  onEnd,
  roomScale,
  canMove,
) {
  const avatars = new Map();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let dirty = false,
    arriving = true;
  function clear() {
    for (const avatar of avatars.values()) avatar.dispose();
    avatars.clear();
  }
  function sync(peers, count) {
    const ids = new Set(peers.map((p) => p.id));
    for (const [id, avatar] of avatars) {
      if (!ids.has(id)) {
        avatar.dispose();
        avatars.delete(id);
        dirty = true;
      }
    }
    // Stagger the new arrival only if another person is in the entrance.
    if (arriving && peers.length) {
      const free = (x, z) =>
        peers.every(
          (p) => Math.hypot(p.x * roomScale - x, p.z * roomScale - z) > 1,
        );
      if (!free(position.x, position.z)) {
        for (let i = 0; i < 12; i++) {
          // Look for a visible spot in front of the entrance before trying the sides.
          const a = Math.PI + (i * Math.PI) / 6 + yaw();
          const x = position.x + 2 * Math.sin(a),
            z = position.z + 2 * Math.cos(a);
          if (free(x, z) && canMove(x, z)) {
            position.set(x, position.y, z);
            break;
          }
        }
      }
    }
    arriving = false;
    for (const peer of peers) {
      let avatar = avatars.get(peer.id);
      if (!avatar) {
        avatar = visitor(peer);
        avatar.root.position.set(peer.x * roomScale, 0, peer.z * roomScale);
        scene.add(avatar.root);
        avatars.set(peer.id, avatar);
        dirty = true;
      }
      avatar.to.set(peer.x * roomScale, 0, peer.z * roomScale);
      avatar.yaw = peer.a;
    }
    onStatus(count);
  }
  const meeting = await joinMeeting(
    room,
    () => ({
      x: position.x / roomScale,
      z: position.z / roomScale,
      a: yaw(),
    }),
    sync,
    () => {
      clear();
      onEnd();
    },
    () => onStatus(null),
  );
  return {
    ...meeting,
    tick(time, dt) {
      let changed = dirty;
      dirty = false;
      for (const [id, avatar] of avatars) {
        if (avatar.tick(dt, position, meeting.speaking(id), reduced.matches))
          changed = true;
      }
      return changed;
    },
    dispose() {
      meeting.dispose();
      clear();
    },
  };
}

import { t } from "./i18n.js";

export function identity(peer) {
  const key = String(peer.id).replaceAll("-", "");
  const index = parseInt(key.slice(-6), 16) || 0;
  const colors = [
    "#ff8653",
    "#63cec1",
    "#e5adff",
    "#ffcb65",
    "#81adff",
    "#ef8297",
  ];
  return {
    color: colors[index % colors.length],
    name:
      peer.nick && peer.nick !== "Visitante"
        ? peer.nick
        : t("Visitante") + " " + key.slice(0, 3).toUpperCase(),
  };
}

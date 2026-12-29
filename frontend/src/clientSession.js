import { useEffect, useState, useSyncExternalStore } from "react";

// Chargé après le montage, côté navigateur seulement : le rendu serveur et le cache public restent en mode visiteur.
let session;
const visitor = { status: "loading", user: null, company: null, links: [] };
// import.meta.env.SSR : l'image de rendu serveur n'installe pas le paquet.
const load = () => import.meta.env.SSR ? Promise.resolve(null) : session ??= import("@prodigital/espace-client/session")
  .then(({ createClientSession }) => createClientSession(window.__CLIENT_SPACE_CONFIG__));

export function useClientSession() {
  const [client, setClient] = useState(null);
  useEffect(() => {
    let live = true;
    load().then(value => { if (live) setClient(value); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const state = useSyncExternalStore(client ? client.subscribe : () => () => undefined,
    client ? client.getState : () => visitor, () => visitor);
  return { client, state };
}

export function useSubscription(application) {
  const { state } = useClientSession();
  return state.subscriptions?.find(item => item.application === application);
}

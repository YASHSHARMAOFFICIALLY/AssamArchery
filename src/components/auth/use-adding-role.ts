import { useSyncExternalStore } from "react";

/** The account page adds this to the address when a member wants another role. */
const ADD_ROLE = "?add-role";

const watchNothing = () => () => {};
const readSuffix = () => (window.location.search === ADD_ROLE ? ADD_ROLE : "");
const readServerSuffix = () => "";

/** "?add-role" for a member who is adding a role, and "" for everyone else. */
export function useAddRoleSuffix() {
  return useSyncExternalStore(watchNothing, readSuffix, readServerSuffix);
}

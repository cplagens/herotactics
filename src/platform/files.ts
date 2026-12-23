// Files that the player takes along or brings back.

/** Where a phone offers it, the file goes to the app of the player's choice, otherwise into the downloads. */
export async function offerFile(name: string, text: string): Promise<void> {
  const file = new File([text], name, { type: "application/json" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (error) {
      // Changed their mind. Anything else: the download still works
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Safari reads the file only after the click
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** iPhone and iPad delete the storage of pages that are not on the home screen after a while without a visit. */
export function forgetsSaves(): boolean {
  const apple =
    /iPhone|iPad/.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
  return apple && !matchMedia("(display-mode: standalone)").matches;
}

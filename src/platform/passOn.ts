// Passes a link on to other people: the player chooses the app and the person, the game learns nothing of either.

/** The part of `navigator` that this needs. Old browsers and pages without https have neither. */
export type Sharer = {
  readonly share?: (data: ShareData) => Promise<void>;
  readonly clipboard?: { readonly writeText: (text: string) => Promise<void> };
};

/** `failed`: the browser allows neither, the player has to copy the link by hand. */
export type PassedOn = "shared" | "dismissed" | "copied" | "failed";

export async function passOn(
  /** `copy`: what lands in the clipboard if the browser cannot share, missing = only the link. */
  data: {
    readonly title: string;
    readonly text: string;
    readonly url: string;
    readonly copy?: string;
  },
  browser: Sharer = navigator,
): Promise<PassedOn> {
  if (browser.share) {
    try {
      await browser.share({ title: data.title, text: data.text, url: data.url });
      return "shared";
    } catch (error) {
      // Changed their mind: a copied link would be a surprise then. Anything else: copying may still work
      if (error instanceof DOMException && error.name === "AbortError") return "dismissed";
    }
  }
  if (!browser.clipboard) return "failed";
  try {
    await browser.clipboard.writeText(data.copy ?? data.url);
    return "copied";
  } catch {
    return "failed";
  }
}

/** Where the game is at home, as the page itself tells search engines: not the address of a test build. */
export function homeLink(): string {
  const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  return link?.href ?? location.origin + location.pathname;
}

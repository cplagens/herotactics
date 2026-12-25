// "Recommend" for the title screen and the end of a tournament: connects the button with the browser.
import { t } from "./i18n/i18n.ts";
import { homeLink, passOn } from "./platform/passOn.ts";
import { recommendRow } from "./ui/recommendRow.ts";

export function recommend(): HTMLElement {
  const url = homeLink();
  return recommendRow(url, () => passOn({ title: t("title.page"), text: t("recommend.text"), url }));
}

import type { PageProps } from "../SettingsApp";
import { DeleteData } from "../../components/DeleteData";
import { AiProviderSetting } from "../../components/AiProviderSetting";

export function PrivacyPage(_props: PageProps) {
  return (
    <>
      <header className="page-head">
        <h1>Privacy &amp; data</h1>
        <p className="lead">What NewQ keeps, what it sends, and when it asks for permission.</p>
      </header>

      <AiProviderSetting />

      <fieldset>
        <legend>What NewQ keeps</legend>
        <p>This browser stores your preferences and learning progress. Ask NewQ remembers recent conversation turns for this tab. Clear conversation removes them. Speech recognition runs on this device. Studio drafts and study documents stay in memory until you leave their workspace or export a copy.</p>
      </fieldset>
      <fieldset>
        <legend>When you ask AI</legend><p>AI questions send recent turns to the selected provider. Document questions also send an excerpt. Automatic selection can try another configured provider. Select a specific provider above to limit where your request goes.</p>
      </fieldset>
      <fieldset>
        <legend>Delete my data</legend>
        <DeleteData />
        <p className="hint">This does not control a third-party AI service's own retention policy.</p>
      </fieldset>
    </>
  );
}

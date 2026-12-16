import { useSaveStore } from '../../state/saveStore.ts';
import { SourcePicker } from '../components/SourcePicker.tsx';
import { WheresMyFile } from '../components/season/WheresMyFile.tsx';
import { useLocale, useT } from '../../i18n/index.ts';
import { loadErrorText } from '../lib/loadErrorText.ts';

// Import landing: pick an existing `.sav` (drag-drop or picker) or start from a
// prebuilt sandbox vault. Both land in the same editable workspace and both download as a real
// `.sav`. Uses the shared SourcePicker so it stays visually identical to the Season onboarding.
export function ImportView() {
  const t = useT();
  const { locale } = useLocale();
  const importFromText = useSaveStore((s) => s.importFromText);
  const importBaseline = useSaveStore((s) => s.importBaseline);
  const status = useSaveStore((s) => s.status);
  const error = useSaveStore((s) => s.error);

  const loadFiles = async (files: FileList) => {
    const file = files[0];
    if (file) await importFromText(await file.text(), file.name);
  };

  return (
    <SourcePicker
      title={t('import.title')}
      description={t('import.description')}
      uploadTitle={t('import.uploadTitle')}
      uploadDescription={t('import.uploadDescription')}
      uploadHint={t('import.uploadHint')}
      uploadButtonLabel={t('import.chooseFile')}
      accept=".sav,.bkp"
      busy={status === 'loading'}
      onFiles={(files) => void loadFiles(files)}
      prebuiltTitle={t('import.prebuiltTitle')}
      prebuiltDescription={t('import.prebuiltDescription')}
      prebuiltButtonLabel={t('import.startFresh')}
      prebuiltDisabled={status === 'loading'}
      onPrebuilt={() => void importBaseline()}
      error={status === 'error' ? loadErrorText(error, locale, t) : null}
      help={<WheresMyFile variant="save" />}
    />
  );
}

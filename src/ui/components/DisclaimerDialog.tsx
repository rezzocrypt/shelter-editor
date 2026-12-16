import * as Dialog from './ModalDialog.tsx';
import { MODAL_SMALL } from '../lib/modalClasses.ts';
import { useT } from '../../i18n/index.ts';

interface DisclaimerDialogProps {
  open: boolean;
  onAccept: () => void;
}

// One-time disclaimer gate. Acceptance is persisted by
// the caller; the dialog has no dismiss path other than "I understand".
export function DisclaimerDialog({ open, onAccept }: DisclaimerDialogProps) {
  const t = useT();
  return (
    <Dialog.Root open={open}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className={`${MODAL_SMALL} p-6`}>
          <Dialog.Title className="text-lg font-semibold">{t('disclaimer.title')}</Dialog.Title>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-neutral-300">
            <Dialog.Description>{t('disclaimer.bodyPrivacy')}</Dialog.Description>
            <p>{t('disclaimer.bodyRisk')}</p>
            <p>{t('disclaimer.bodyLegal')}</p>
          </div>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={onAccept}
              className="rounded bg-amber-500 px-4 py-2 text-sm font-medium text-[#171717] transition-colors hover:bg-amber-400"
            >
              {t('disclaimer.accept')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

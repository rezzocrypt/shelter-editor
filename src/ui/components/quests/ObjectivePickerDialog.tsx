import { useMemo } from 'react';
import * as Dialog from '../ModalDialog.tsx';
import type { ColumnDef } from '../table/tableFeatures.ts';

import type { ObjectiveDef } from '../../../domain/gamedata/schemas.ts';
import { UnifiedTable } from '../table/UnifiedTable.tsx';
import { badgeColumn } from '../table/columnKit.tsx';
import {
  objectiveCatalogSchema,
  OBJECTIVE_PICKER_PRESET,
} from '../table/schemas/objectiveCatalogSchema.tsx';
import { MODAL_LARGE } from '../../lib/modalClasses.ts';
import { useT } from '../../../i18n/index.ts';

// Objective-slot picker: the full 530-entry catalog in the unified table (non-rotation/duplicate
// ids are inert on load, so all entries are offered). `virtualized` defaults true; jsdom tests pass false.

interface ObjectivePickerDialogProps {
  objectives: ObjectiveDef[];
  /** The id currently in the slot, badged in the table. */
  currentId: string | null;
  onPick: (objectiveID: string) => void;
  onClose: () => void;
  virtualized?: boolean;
}

export function ObjectivePickerDialog({
  objectives,
  currentId,
  onPick,
  onClose,
  virtualized = true,
}: ObjectivePickerDialogProps) {
  const t = useT();
  const schema = useMemo(() => objectiveCatalogSchema(t), [t]);

  // Prepend a non-interactive "Current" badge column so the slot's objective is obvious.
  const leading = useMemo<ColumnDef<ObjectiveDef>[]>(
    () => [
      badgeColumn<ObjectiveDef>({
        id: '_current',
        label: t('quests.picker.current'),
        predicate: (o) => o.m_objectiveID === currentId,
        size: 76,
      }),
    ],
    [currentId, t],
  );

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className={`${MODAL_LARGE} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-base font-semibold">
              {t('quests.picker.title')}
            </Dialog.Title>
            <Dialog.Close
              aria-label={t('quests.picker.closeAria')}
              className="rounded px-2 py-1 text-neutral-400 hover:text-neutral-100"
            >
              ✕
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            {t('quests.picker.description')}
          </Dialog.Description>

          <UnifiedTable<ObjectiveDef>
            className="mt-3 min-h-0 flex-1"
            virtualized={virtualized}
            schema={schema}
            persistKey="objectivePicker"
            preset={OBJECTIVE_PICKER_PRESET}
            leading={leading}
            data={objectives}
            getRowId={(o) => o.m_objectiveID}
            enableGlobalFilter
            searchLabel={t('quests.picker.searchLabel')}
            searchPlaceholder={t('quests.picker.searchPlaceholder')}
            initialSorting={[
              { id: 'tier', desc: false },
              { id: 'objective', desc: false },
            ]}
            onRowClick={(o) => onPick(o.m_objectiveID)}
            emptyState={t('quests.picker.empty')}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

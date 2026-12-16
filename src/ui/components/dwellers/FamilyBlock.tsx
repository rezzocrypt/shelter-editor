import { useMemo } from 'react';
import { useSaveStore } from '../../../state/saveStore.ts';
import { useSectionNavigate } from '../../routing/useSectionNavigate.ts';
import { useGameData } from '../../hooks/useGameData.ts';
import { selectFamily, type FamilyMember } from '../../../domain/selectors/familySelectors.ts';
import { useT } from '../../../i18n/index.ts';

// Блок родственных связей в карточке жителя: партнёр, родители, бабушки и дедушки, дети.
// Жителей из убежища можно открыть в карточке; отсутствующих берём из справочника.

function MemberChip({ member }: { member: FamilyMember }) {
  const t = useT();
  const goTo = useSectionNavigate();
  const label = (
    <>
      {member.special && <span className="text-amber-400">★ </span>}
      {member.name}
    </>
  );
  if (member.inVault && member.id !== null) {
    return (
      <button
        type="button"
        onClick={() => goTo('dwellers', member.id)}
        className="rounded border border-neutral-700 bg-neutral-800/60 px-2 py-0.5 text-xs text-neutral-200 hover:bg-neutral-700"
        title={t('dwellerFamily.openDweller')}
      >
        {label}
      </button>
    );
  }
  return (
    <span
      className="rounded border border-neutral-800 px-2 py-0.5 text-xs text-neutral-400"
      title={member.special ? t('dwellerFamily.specialNotInVault') : t('dwellerFamily.notInVault')}
    >
      {label}
    </span>
  );
}

function Row({ label, members }: { label: string; members: FamilyMember[] }) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-24 shrink-0 text-xs text-neutral-400">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {members.length === 0 ? (
          <span className="text-xs text-neutral-400">–</span>
        ) : (
          members.map((m, i) => <MemberChip key={`${m.id ?? 'x'}-${i}`} member={m} />)
        )}
      </div>
    </div>
  );
}

export function FamilyBlock({ serializeId }: { serializeId: number }) {
  const t = useT();
  const save = useSaveStore((s) => s.save);
  const { data: gameData } = useGameData();

  const family = useMemo(
    () => (save && gameData ? selectFamily(save, serializeId, gameData.uniqueDwellers) : null),
    [save, gameData, serializeId],
  );

  if (!family) return null;
  const { partner, parents, grandparents, children } = family;
  const hasAny =
    partner !== null || parents.length > 0 || grandparents.length > 0 || children.length > 0;

  return (
    <section className="mt-4">
      <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400/80">
        {t('dwellerFamily.title')}
      </h4>
      {hasAny ? (
        <div className="space-y-1.5">
          <Row label={t('dwellerFamily.partner')} members={partner ? [partner] : []} />
          <Row label={t('dwellerFamily.parents')} members={parents} />
          <Row label={t('dwellerFamily.grandparents')} members={grandparents} />
          <Row label={t('dwellerFamily.children')} members={children} />
        </div>
      ) : (
        <p className="text-xs text-neutral-400">{t('dwellerFamily.empty')}</p>
      )}
    </section>
  );
}

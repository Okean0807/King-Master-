import { useState } from 'react';
import { RELATIONSHIP_STATUS_LABELS, type RelationshipStatus } from '../data/socialConfig';
import { listPersonRelationships } from '../sim/relationships';
import { useGameStore } from '../store/gameStore';
import { FamilyTreeGraph, buildTreePersonMap } from './FamilyTreeGraph';

type TreeTabId = 'tree' | 'relations' | 'chronicle';

function statusColorClass(status: RelationshipStatus): string {
  if (status === 'spouse' || status === 'lover') return 'text-[#f2b3c2] border-[#96495d] bg-[#361822]';
  if (status === 'friend') return 'text-[#a8dc88] border-[#507c3c] bg-[#1a2b14]';
  if (status === 'blood_enemy') return 'text-[#ff9c92] border-[#a8382c] bg-[#3b1310]';
  if (status === 'rival') return 'text-[#e9a473] border-[#8c522c] bg-[#2e1b10]';
  return 'text-[#cbb894] border-[#524536] bg-[#211b15]';
}

export function FamilyTreeModal() {
  const targetId = useGameStore((s) => s.familyTreeTargetId);
  const settlement = useGameStore((s) => s.settlement);
  const openFamilyTree = useGameStore((s) => s.openFamilyTree);
  const closeFamilyTree = useGameStore((s) => s.closeFamilyTree);
  const [tab, setTab] = useState<TreeTabId>('tree');

  if (!targetId) return null;

  const people = buildTreePersonMap(settlement);
  const self = people.get(targetId);
  const clan = self?.clanId && settlement.clans ? settlement.clans[self.clanId] : null;
  const rels = listPersonRelationships(settlement.relationships, targetId);
  const isDynastyMember = Boolean(self?.dynasty || (clan && settlement.dynasty && clan.name === settlement.dynasty.houseName));

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#090604]/85 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Родовое древо и Летопись рода"
      data-testid="family-tree-modal"
    >
      <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col panel-wood frame-iron frame-iron-rivets overflow-hidden">
        <div className="panel-wood-header flex items-center justify-between gap-2 px-3.5 py-2.5 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#f0e2c6] truncate">
              Родовое древо: {self?.name ?? targetId}
            </h2>
            <p className="text-[11px] text-[#baa98a] truncate">
              {clan ? `${clan.name} · ${clan.originRegion}` : 'Общинная родословная и связи'}
            </p>
          </div>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть Родовое древо"
            data-testid="family-tree-close-btn"
            onClick={closeFamilyTree}
            className="btn-iron min-w-[36px] min-h-[36px] flex items-center justify-center text-lg leading-none cursor-pointer shrink-0"
          >
            ×
          </button>
        </div>

        <div className="px-3 pt-2 pb-1.5 flex flex-wrap items-center gap-1.5 border-b border-[#3a2f24] shrink-0">
          {(
            [
              ['tree', '🌳 Древо рода'],
              ['relations', `🤝 Связи (${rels.length})`],
              ['chronicle', '📜 Летопись рода'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              tabIndex={-1}
              data-testid={`family-tree-tab-${id}`}
              onClick={() => setTab(id)}
              className={`btn-iron px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${tab === id ? 'btn-iron-active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto iron-scroll p-3 sm:p-4 space-y-3">
          {tab === 'tree' && (
            <FamilyTreeGraph
              settlement={settlement}
              personId={targetId}
              onSelectPerson={(nextId) => openFamilyTree(nextId)}
            />
          )}

          {tab === 'relations' && (
            <div className="space-y-2" data-testid="family-tree-relations">
              {rels.length === 0 ? (
                <div className="inset-slot p-3 text-xs text-[#a99878]">
                  У {self?.name ?? 'персоны'} пока нет выраженных личных связей или вражды.
                </div>
              ) : (
                rels.map(({ otherId, edge }) => {
                  const other = people.get(otherId);
                  return (
                    <button
                      key={otherId}
                      type="button"
                      tabIndex={-1}
                      onClick={() => { openFamilyTree(otherId); setTab('tree'); }}
                      className="w-full btn-iron px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#f0e2c6] truncate">
                          {other?.name ?? otherId}
                          {other && !other.living && !other.dynasty?.alive ? ' (почил)' : ''}
                        </div>
                        <div className="text-[10px] text-[#a99878]">Нажмите, чтобы открыть древо</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-[10px] px-2 py-0.5 rounded-[2px] border font-semibold ${statusColorClass(edge.status)}`}>
                          {RELATIONSHIP_STATUS_LABELS[edge.status]}
                        </span>
                        <span className="font-mono-num text-xs font-bold text-[#e6c88a]">
                          {edge.score > 0 ? `+${edge.score}` : edge.score}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {tab === 'chronicle' && (
            <div className="space-y-2" data-testid="family-tree-chronicle">
              {clan && (
                <div className="inset-slot p-2.5 space-y-1">
                  <div className="text-xs font-bold text-[#f0cf88]">{clan.name} — {clan.originRegion}</div>
                  <p className="text-[11px] text-[#cbb894]">{clan.originStory}</p>
                </div>
              )}
              <div className="inset-slot p-2.5 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-[#c89b4b] font-bold">События рода</div>
                {(clan?.chronicle ?? []).length === 0 ? (
                  <div className="text-xs text-[#a99878]">Записей в летописи рода пока нет.</div>
                ) : (
                  clan!.chronicle.map((line, i) => (
                    <div key={i} className="text-[11px] text-[#e0d2b8] leading-snug">• {line}</div>
                  ))
                )}
              </div>
              {isDynastyMember && settlement.dynasty && (
                <div className="inset-slot p-2.5 space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-[#d7ad5c] font-bold">Династическая летопись</div>
                  {settlement.dynasty.chronicle.map((entry) => (
                    <div key={entry.id} className="text-[11px] text-[#dfd1b5] leading-snug">
                      <span className="font-mono-num text-[#c89b4b] mr-1">Г.{entry.year}, Д.{entry.day}:</span>
                      {entry.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

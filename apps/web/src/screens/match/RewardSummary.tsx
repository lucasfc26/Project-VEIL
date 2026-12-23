import { accountStrings as text, achievementText, itemName } from '../../app/strings-account';
import { useSession } from '../../state/session.store';
import { LevelBar } from '../menu/parts';

/** O que a partida rendeu à conta de quem está vendo. Visitantes não têm o que mostrar. */
export function RewardSummary() {
  const reward = useSession((state) => state.reward);
  if (!reward) return null;
  return (
    <section className="reward" aria-label={text.rewardTitle}>
      <strong>{text.gained(reward.xpGained)}</strong>
      <LevelBar xp={reward.xp} />
      <ul>
        {reward.achievements.map((key) => (
          <li key={key}>
            {text.newAchievement}: <strong>{achievementText[key].name}</strong>
          </li>
        ))}
        {reward.items.map((id) => (
          <li key={id}>
            {text.newItem}: <strong>{itemName(id)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

import { Projects, Users } from "@/db/schema";
import type { Actor } from "@/features/projects/lib/comment-writes";
import type { withRollback } from "./db";

type Tx = Parameters<Parameters<typeof withRollback>[0]>[0];

/** Marks test rows so they're easy to spot (they're rolled back anyway). */
export const TEST_TAG = "zztest";

/**
 * Two projects and three people inside the test's transaction: two members
 * and the owner. The owner here is an Actor flag, as the actions pass it.
 */
export async function seed(tx: Tx) {
  const run = `${TEST_TAG}${crypto.randomUUID().slice(0, 8)}`;
  const [project, other] = await tx
    .insert(Projects)
    .values([{ title: `${run} project` }, { title: `${run} other` }])
    .returning();
  const person = async (name: string) => {
    const [row] = await tx
      .insert(Users)
      .values({
        userId: `${run}_${name}`,
        name: `Test ${name}`,
        email: `${run}-${name}@example.invalid`,
      })
      .returning();
    return row;
  };
  const [alice, bob, owner] = [
    await person("alice"),
    await person("bob"),
    await person("owner"),
  ];
  const actor = (id: number, isOwner = false): Actor => ({ id, isOwner });
  return {
    run,
    project,
    other,
    users: { alice, bob, owner },
    A: actor(alice.id),
    B: actor(bob.id),
    O: actor(owner.id, true),
    viewers: {
      public: null,
      alice: actor(alice.id),
      bob: actor(bob.id),
      owner: actor(owner.id, true),
    },
  };
}

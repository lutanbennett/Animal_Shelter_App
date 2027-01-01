/**
 * The order a staged bill is filed in (#updct t9): move the file, and only then make its inbox card. A move that fails
 * leaves no card, so trying again cannot make a second one. Drive can apply a move and lose the answer, so a failed move
 * is also moved back.
 */
export async function moveThenMakeCard<T>(steps: { move: () => Promise<unknown>; moveBack: () => Promise<unknown>; makeCard: () => Promise<T> }): Promise<T> {
  try {
    await steps.move();
  } catch (err) {
    await steps.moveBack();
    throw err;
  }
  return steps.makeCard();
}

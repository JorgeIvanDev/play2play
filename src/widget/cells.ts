/** Turns counts into rows of small triangles, the way PLAY2PLAY pictures kids' spots. */

const MOST_CELLS = 60;
const SPOTS_PER_CELL = [1, 2, 5, 10, 20, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10_000];

export interface Cells {
  /** One letter per triangle: "v" for checked, "p" for paid and still to be checked. */
  cells: string;
  perCell: number;
}

export function spotCells(verified: number, awaiting: number): Cells {
  const total = verified + awaiting;
  const perCell = SPOTS_PER_CELL.find((n) => Math.ceil(total / n) <= MOST_CELLS) ?? total;
  // Rounded down, so the picture never claims more than was checked.
  const solid = Math.floor(verified / perCell);
  return { cells: 'v'.repeat(solid) + 'p'.repeat(Math.ceil(total / perCell) - solid), perCell };
}

export function cellsKey({ cells, perCell }: Cells): string {
  if (cells === '') return 'Spots show up here once a club has been paid.';
  const each = perCell === 1 ? 'one spot' : `${perCell.toLocaleString('en-US')} spots`;
  return `Each triangle is ${each}. Solid means checked.`;
}

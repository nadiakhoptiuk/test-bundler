/**
 * @typedef {import("../generated/api").CartTransformRunInput} CartTransformRunInput
 * @typedef {import("../generated/api").CartTransformRunResult} CartTransformRunResult
 */

/** @type {CartTransformRunResult} */
const NO_CHANGES = {
  operations: [],
};

function allocateQuantity(lines, needed) {
  const allocated = [];
  let remaining = needed;

  for (const line of lines) {
    if (remaining <= 0) break;

    const quantity = Math.min(line.quantity, remaining);
    allocated.push({ line, quantity });
    remaining -= quantity;
  }

  return allocated;
}

export function cartTransformRun(input) {
  const operations = [];

  for (const line of input.cart.lines) {
    console.log("line.merchandise.__typename", line.merchandise.__typename, JSON.stringify(line.merchandise.is_custom_bundle), JSON.stringify(line.merchandise.component_reference?.jsonValue));    
    
    if (line.merchandise.__typename !== "ProductVariant" || !line.merchandise.is_custom_bundle) {
      continue;
    }

    const componentReferences = line.merchandise.component_reference?.jsonValue ?? [];      

    if (!Array.isArray(componentReferences) || componentReferences.length === 0) {
      continue;
    }

    operations.push({
      lineExpand: {
        cartLineId: line.id,
        expandedCartItems: componentReferences.map((merchandiseId) => ({
          merchandiseId,
          quantity: 1,
        })),
      },
    });
  }

  const bundleRule = input?.shop?.bundle_rule;

  if(!bundleRule) {
    return operations.length
    ? { operations }
    : NO_CHANGES;
  }

  const parentVariant = bundleRule?.parentVariant.jsonValue ?? null;
  const bundlePrice = bundleRule?.bundlePrice.jsonValue ?? null;
  const group1 = bundleRule?.group1.jsonValue ?? [];
  const group2 = bundleRule?.group2.jsonValue ?? [];

  if (!parentVariant || group1.length === 0 || group2.length === 0 || !bundlePrice) {
    return operations.length
      ? { operations }
      : NO_CHANGES;
  }

  console.log("group1", JSON.stringify(group1));
  console.log("group2", JSON.stringify(group2));
  console.log("parentVariant", JSON.stringify(parentVariant));
  console.log("bundlePrice", JSON.stringify(bundlePrice));

  const group1Lines = [];
  const group2Lines = [];

  for (const line of input.cart.lines) {
    if (line.merchandise.__typename !== "ProductVariant") continue;

    const id = line.merchandise.id;

    if (group1.includes(id)) {
      group1Lines.push(line);
    }

    if (group2.includes(id)) {
      group2Lines.push(line);
    }
  }

  if (group1Lines.length > 0 && group2Lines.length > 0) {
    const totalQuantity1 = group1Lines.reduce((sum, line) => sum + line.quantity, 0);
    const totalQuantity2 = group2Lines.reduce((sum, line) => sum + line.quantity, 0);
    const bundleCount = Math.min(totalQuantity1, totalQuantity2);

    if (bundleCount > 0) {
      const allocatedGroup1 = allocateQuantity(group1Lines, bundleCount);
      const allocatedGroup2 = allocateQuantity(group2Lines, bundleCount);
      const allocatedLines = [...allocatedGroup1, ...allocatedGroup2];

      const originalTotal = allocatedLines.reduce(
        (sum, { line, quantity }) => sum + Number(line.cost.amountPerQuantity.amount) * quantity,
        0,
      );

      const targetPrice = Number(bundlePrice) * bundleCount;

      const linesMerge = {
        parentVariantId: parentVariant,
        cartLines: allocatedLines.map(({ line, quantity }) => ({
          cartLineId: line.id,
          quantity,
        })),
      };

      if (originalTotal > 0 && targetPrice < originalTotal) {
        const percentageDecrease = ((originalTotal - targetPrice) / originalTotal) * 100;

        linesMerge.price = {
          percentageDecrease: {
            value: percentageDecrease,
          },
        };
      }

      operations.push({ linesMerge });
    }
  }

  console.log(JSON.stringify(operations), 'operations');

  return operations.length
    ? { operations }
    : NO_CHANGES;
}
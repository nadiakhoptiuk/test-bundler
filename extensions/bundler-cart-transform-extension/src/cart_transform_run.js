/**
 * @typedef {import("../generated/api").CartTransformRunInput} CartTransformRunInput
 * @typedef {import("../generated/api").CartTransformRunResult} CartTransformRunResult
 */

/** @type {CartTransformRunResult} */
const NO_CHANGES = {
  operations: [],
};

export function cartTransformRun(input) {
  const operations = [];

  // console.log("cartTransformRun bundler rule", JSON.stringify(input?.shop?.bundleRule));

  for (const line of input.cart.lines) {
    console.log("line.merchandise.__typename", line.merchandise.__typename, JSON.stringify(line.merchandise.is_custom_bundle), JSON.stringify(line.merchandise.component_reference?.jsonValue));
    
    if (line.merchandise.__typename !== "ProductVariant" || !line.merchandise.is_custom_bundle) {
      continue;
    }

    const componentReferences =
      line.merchandise.component_reference?.jsonValue ?? [];
    
      console.log('componentReferences', componentReferences);
      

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

  console.log("operations", JSON.stringify(operations));

  return operations.length
    ? { operations }
    : NO_CHANGES;
}
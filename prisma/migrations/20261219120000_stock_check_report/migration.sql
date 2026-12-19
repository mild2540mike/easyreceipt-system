SET XACT_ABORT ON;
BEGIN TRANSACTION;

ALTER TABLE [dbo].[stock_checks] ADD [branchName] NVARCHAR(160) NULL;
ALTER TABLE [dbo].[stock_check_items] ADD [costPerUnit] DECIMAL(18,2) NULL;

-- Only adjustments have historical unit costs. Leave unknown costs null.
EXEC sp_executesql N'
  UPDATE i SET i.[costPerUnit] = m.[unitCost]
  FROM [dbo].[stock_check_items] i
  JOIN [dbo].[stock_checks] c ON c.[id] = i.[stockCheckId]
  JOIN [dbo].[stock_movements] m ON m.[referenceId] = c.[id]
    AND m.[referenceType] = ''stock_check'' AND m.[branchId] = c.[branchId]
    AND m.[ingredientId] = i.[ingredientId] AND m.[unit] = i.[unit]';

COMMIT TRANSACTION;

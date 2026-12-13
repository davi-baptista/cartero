ALTER TYPE "TransactionType" ADD VALUE 'PRODUCT_SALE';

CREATE TABLE "ProductSale" (
    "saleId" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "personId" TEXT,
    "cost" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "ProductSale_pkey" PRIMARY KEY ("saleId")
);

CREATE UNIQUE INDEX "ProductSale_purchaseId_key" ON "ProductSale"("purchaseId");

ALTER TABLE "ProductSale" ADD CONSTRAINT "ProductSale_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductSale" ADD CONSTRAINT "ProductSale_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductSale" ADD CONSTRAINT "ProductSale_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Receivable" ADD COLUMN "productSaleId" TEXT;
CREATE INDEX "Receivable_productSaleId_idx" ON "Receivable"("productSaleId");
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_productSaleId_fkey" FOREIGN KEY ("productSaleId") REFERENCES "ProductSale"("saleId") ON DELETE RESTRICT ON UPDATE CASCADE;

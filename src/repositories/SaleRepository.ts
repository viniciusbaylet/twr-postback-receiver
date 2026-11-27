import prisma from "../prisma/client";
import { CreateSale, SaleResponse, SaleStatus } from "../types/sale.type";

const VALID_SALE_STATUSES: SaleStatus[] = ["pending", "approved", "refused", "cancelled", "chargeback"];

function toSaleStatus(status: string): SaleStatus {
    if (!VALID_SALE_STATUSES.includes(status as SaleStatus)) {
        throw new Error(`Status de venda inválido no banco: ${status}`);
    }
    return status as SaleStatus;
}

function toSaleResponse(sale: { id: string; transactionId: string; customerEmail: string; amount: number; currency: string; status: string; receivedAt: Date; }): SaleResponse {
    return {
        ...sale,
        status: toSaleStatus(sale.status),
    };
}

export class SaleRepository {
    async create(data: CreateSale): Promise<SaleResponse> {
        const created = await prisma.sale.create({
            data: {
                transactionId: data.transactionId,
                customerEmail: data.customerEmail,
                amount: data.amount,
                currency: data.currency || "BRL",
                status: data.status ?? "pending",
            },
        });

        return toSaleResponse(created);
    }

    async findAll(): Promise<SaleResponse[]> {
        const sales = await prisma.sale.findMany({
            orderBy: { receivedAt: "desc" },
        });

        return sales.map(toSaleResponse);
    }

    async findByTransactionId(transactionId: string): Promise<SaleResponse | null> {
        const sale = await prisma.sale.findUnique({
            where: { transactionId },
        });

        return sale ? toSaleResponse(sale) : null;
    }

    async updateStatus(id: string, status: SaleStatus): Promise<SaleResponse> {
        const updated = await prisma.sale.update({
            where: { id },
            data: { status },
        });

        return toSaleResponse(updated);
    }
}
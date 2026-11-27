import { SaleRepository } from "../repositories/SaleRepository";
import { CreateSale, SaleStatus } from "../types/sale.type";

export class SaleService {

    constructor(private readonly saleRepository: SaleRepository) { }

    async processWebhook(payload: CreateSale) {
        if (!payload || !payload.transactionId || !payload.amount) {
            throw new Error('Payload inválido. Os campos transactionId e amount são obrigatórios.');
        }

        if (typeof payload.amount !== "number" || !Number.isFinite(payload.amount) || payload.amount <= 0) {
            throw new Error("Payload inválido: amount deve ser maior que zero.");
        }

        const incomingStatus: SaleStatus = payload.status ?? "pending";
        const existingSale = await this.saleRepository.findByTransactionId(payload.transactionId);

        if (existingSale) {
            if (existingSale.status === incomingStatus) {
                return existingSale;
            }

            this.validateStatusTransition(existingSale.status, incomingStatus);
            return await this.saleRepository.updateStatus(existingSale.id, incomingStatus);
        }

        return await this.saleRepository.create({
            ...payload,
            status: incomingStatus,
        });
    }

    private validateStatusTransition(currentStatus: SaleStatus, nextStatus: SaleStatus) {
        const allowedTransitions: Record<SaleStatus, SaleStatus[]> = {
            pending: ["approved", "cancelled"],
            approved: ["refused", "chargeback"],
            refused: [],
            cancelled: [],
            chargeback: [],
        };

        if (!allowedTransitions[currentStatus].includes(nextStatus)) {
            throw new Error(`Transição de status inválida: ${currentStatus} -> ${nextStatus}`);
        }
    }

    async getSalesReport() {
        const sales = await this.saleRepository.findAll();

        const approvedSales = sales.filter((sale) => sale.status === "approved");
        const totalApprovedRevenue = approvedSales.reduce((acc, sale) => acc + sale.amount, 0);

        return {
            summary: {
                totalSalesCount: sales.length,
                approvedSalesCount: approvedSales.length,
                totalApprovedRevenue,
                currency: "BRL",
            },
            data: sales,
        };
    }
}
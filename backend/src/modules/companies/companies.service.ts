
import { CompanyRepository } from './companies.repository';
import { generateUUID } from '../../utils/uuid';

export class CompanyService {
  private repository = new CompanyRepository();

  async createCompany(data: any) {
    const id = generateUUID();
    const newCompany = {
      id,
      name: data.name,
      tax_id: data.tax_id,
      plan: data.plan || 'Basic',
      status: 'Active'
    };
    
    await this.repository.create(newCompany);
    return newCompany;
  }

  async getCompany(id: string) {
    const company = await this.repository.findById(id);
    if (!company) throw new Error('Empresa no encontrada');
    return company;
  }

  async listCompanies() {
    return await this.repository.findAll();
  }

  async updateSettings(id: string, settings: any) {
    await this.repository.updateSettings(id, settings);
  }

  // Fix: Added updateCompany method to handle requests from Companies.tsx
  async updateCompany(id: string, data: any) {
    await this.repository.update(id, data);
  }

  // Fix: Added deleteCompany method to handle requests from Companies.tsx
  async deleteCompany(id: string) {
    await this.repository.delete(id);
  }
}

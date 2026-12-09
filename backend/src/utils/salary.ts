/**
 * Calculate salary components based on monthly wage
 * 
 * Rules:
 * - Basic Salary: 50% of monthly wage
 * - HRA: 50% of basic salary
 * - Standard Allowance: Fixed 4167
 * - Performance Bonus: 8.33% of wage
 * - LTA: 8.33% of wage
 * - Fixed Allowance: Remaining amount (wage - all other components)
 * - PF Employee: 12% of basic salary
 * - PF Employer: 12% of basic salary
 * - Professional Tax: Fixed 200
 */

export interface SalaryComponents {
    monthlyWage: number;
    yearlyWage: number;
    basicSalary: number;
    hra: number;
    standardAllowance: number;
    performanceBonus: number;
    lta: number;
    fixedAllowance: number;
    pfEmployee: number;
    pfEmployer: number;
    professionalTax: number;
}

export const calculateSalaryComponents = (monthlyWage: number, payableDays?: number, totalDaysInMonth?: number): SalaryComponents => {
    // Round to 2 decimal places helper
    const round = (num: number) => Math.round(num * 100) / 100;

    // Calculate yearly wage
    const yearlyWage = round(monthlyWage * 12);

    const isProrated = payableDays !== undefined && totalDaysInMonth !== undefined && totalDaysInMonth > 0;
    const applicableWage = isProrated
        ? (monthlyWage / totalDaysInMonth!) * payableDays!
        : monthlyWage;

    // Basic Salary: 50% of wage
    const basicSalary = round(applicableWage * 0.5);

    // HRA: 50% of basic salary (25% of wage)
    const hra = round(basicSalary * 0.5);

    // Performance Bonus: 8.33% of wage
    const performanceBonus = round(applicableWage * 0.0833);

    // LTA: 8.33% of wage
    const lta = round(applicableWage * 0.0833);

    // Standard Allowance: ₹4,167/month (pro-rated if applicable, capped to remaining wage so lower salaries stay valid)
    const fullStandardAllowance = 4167.00;
    const targetStandardAllowance = isProrated
        ? round((fullStandardAllowance / totalDaysInMonth!) * payableDays!)
        : fullStandardAllowance;
    const remainingAfterPct = Math.max(0, round(applicableWage - (basicSalary + hra + performanceBonus + lta)));
    const standardAllowance = Math.min(targetStandardAllowance, remainingAfterPct);

    // PF Employee & Employer: 12% of basic salary each
    const pfEmployee = round(basicSalary * 0.12);
    const pfEmployer = round(basicSalary * 0.12);

    // Professional Tax: Fixed ₹200 (₹0 when no payable days in month)
    const professionalTax = isProrated && payableDays! <= 0 ? 0 : 200.00;

    // Fixed Allowance: Remaining amount from applicable wage
    const totalAllocated = basicSalary + hra + standardAllowance + performanceBonus + lta;
    const fixedAllowance = Math.max(0, round(applicableWage - totalAllocated));

    return {
        monthlyWage,
        yearlyWage,
        basicSalary,
        hra,
        standardAllowance,
        performanceBonus,
        lta,
        fixedAllowance,
        pfEmployee,
        pfEmployer,
        professionalTax,
    };
};

export const validateSalaryComponents = (components: SalaryComponents): { valid: boolean; message?: string } => {
    const total = components.basicSalary +
        components.hra +
        components.standardAllowance +
        components.performanceBonus +
        components.lta +
        components.fixedAllowance;

    if (Math.abs(total - components.monthlyWage) > 1) { // Allow 1 rupee difference for rounding
        return {
            valid: false,
            message: `Total salary components (${total}) exceed monthly wage (${components.monthlyWage})`
        };
    }

    if (components.fixedAllowance < 0) {
        return {
            valid: false,
            message: 'Fixed allowance cannot be negative. Please increase the monthly wage.'
        };
    }

    return { valid: true };
};

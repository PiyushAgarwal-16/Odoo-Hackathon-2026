import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateSalaryComponents, validateSalaryComponents } from '../src/utils/salary';

describe('Salary Calculation Engine (Unit Tests)', () => {
    it('calculates exact README components for ₹50,000 monthly wage', () => {
        const c = calculateSalaryComponents(50000);
        assert.equal(c.monthlyWage, 50000);
        assert.equal(c.yearlyWage, 600000);
        assert.equal(c.basicSalary, 25000);
        assert.equal(c.hra, 12500);
        assert.equal(c.standardAllowance, 4167);
        assert.equal(c.performanceBonus, 4165);
        assert.equal(c.lta, 4165);
        assert.equal(c.fixedAllowance, 3);
        assert.equal(c.pfEmployee, 3000);
        assert.equal(c.pfEmployer, 3000);
        assert.equal(c.professionalTax, 200);

        const validation = validateSalaryComponents(c);
        assert.equal(validation.valid, true);
    });

    it('supports wages below ₹50,000 without negative fixedAllowance', () => {
        for (const wage of [5000, 15000, 25000, 30000, 49963]) {
            const c = calculateSalaryComponents(wage);
            assert.ok(c.fixedAllowance >= 0, `fixedAllowance negative for wage ${wage}`);
            assert.ok(c.standardAllowance >= 0, `standardAllowance negative for wage ${wage}`);

            const sum =
                c.basicSalary +
                c.hra +
                c.standardAllowance +
                c.performanceBonus +
                c.lta +
                c.fixedAllowance;
            assert.ok(Math.abs(sum - wage) <= 1, `sum ${sum} mismatch for wage ${wage}`);

            const validation = validateSalaryComponents(c);
            assert.equal(validation.valid, true, `validation failed for wage ${wage}: ${validation.message}`);
        }
    });

    it('supports high wages above ₹50,000 and allocates remainder to fixedAllowance', () => {
        const c = calculateSalaryComponents(100000);
        assert.equal(c.basicSalary, 50000);
        assert.equal(c.hra, 25000);
        assert.equal(c.standardAllowance, 4167);
        assert.equal(c.performanceBonus, 8330);
        assert.equal(c.lta, 8330);
        assert.equal(c.fixedAllowance, 4173);
        assert.equal(validateSalaryComponents(c).valid, true);
    });

    it('pro-rates earnings accurately for partial payable days', () => {
        const halfMonth = calculateSalaryComponents(50000, 15, 30);
        assert.equal(halfMonth.basicSalary, 12500);
        assert.equal(halfMonth.hra, 6250);
        assert.equal(halfMonth.standardAllowance, 2083.5);
        assert.equal(halfMonth.performanceBonus, 2082.5);
        assert.equal(halfMonth.lta, 2082.5);
        assert.equal(halfMonth.fixedAllowance, 1.5);
        assert.equal(halfMonth.pfEmployee, 1500);
        assert.equal(halfMonth.professionalTax, 200);

        const lowHalfMonth = calculateSalaryComponents(30000, 15, 30);
        assert.equal(lowHalfMonth.basicSalary, 7500);
        assert.equal(lowHalfMonth.hra, 3750);
        assert.ok(lowHalfMonth.fixedAllowance >= 0);
        const lowSum =
            lowHalfMonth.basicSalary +
            lowHalfMonth.hra +
            lowHalfMonth.standardAllowance +
            lowHalfMonth.performanceBonus +
            lowHalfMonth.lta +
            lowHalfMonth.fixedAllowance;
        assert.ok(Math.abs(lowSum - 15000) <= 1);
    });

    it('sets professional tax and earnings to 0 when payableDays is 0', () => {
        const zero = calculateSalaryComponents(50000, 0, 31);
        assert.equal(zero.basicSalary, 0);
        assert.equal(zero.hra, 0);
        assert.equal(zero.standardAllowance, 0);
        assert.equal(zero.performanceBonus, 0);
        assert.equal(zero.lta, 0);
        assert.equal(zero.fixedAllowance, 0);
        assert.equal(zero.pfEmployee, 0);
        assert.equal(zero.pfEmployer, 0);
        assert.equal(zero.professionalTax, 0);
    });
});

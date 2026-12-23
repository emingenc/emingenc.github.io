import { TimeLimitExceeded } from './errors.js';

class Meter {
constructor(budget) {
this.ops = 0;
this.budget = budget;
}
charge(amount) {
this.ops += amount;
if (this.ops > this.budget) throw new TimeLimitExceeded();
}
}

export { Meter };

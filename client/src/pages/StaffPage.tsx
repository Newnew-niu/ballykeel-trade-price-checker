import { CustomerSection } from '../staff/CustomerSection';
import { ImportSection } from '../staff/ImportSection';

export function StaffPage() {
  return (
    <>
      <h1>Staff dashboard</h1>
      <ImportSection />
      <CustomerSection />
    </>
  );
}

import { useState } from 'react';
import { CustomerSection } from '../staff/CustomerSection';
import { ImportSection } from '../staff/ImportSection';
import { PartsSection } from '../staff/PartsSection';

export function StaffPage() {
  // Goes up by one after each import or undo, which tells PartsSection to reload.
  const [partsVersion, setPartsVersion] = useState(0);

  return (
    <>
      <h1>Staff dashboard</h1>
      <ImportSection onPartsChanged={() => setPartsVersion((version) => version + 1)} />
      <PartsSection refreshKey={partsVersion} />
      <CustomerSection />
    </>
  );
}

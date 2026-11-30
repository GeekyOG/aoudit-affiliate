import { PageHeader } from "../../components/ui";
import StatementView from "../../components/StatementView";

export default function Statements() {
  return (
    <>
      <PageHeader title="Statements" subtitle="Each month: what your customers paid and your share" />
      <StatementView role="affiliate" base="/affiliates/statements" />
    </>
  );
}

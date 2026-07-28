import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../hooks/useApi";
import { FileSpreadsheet, FileText, Filter, Database, Download } from "lucide-react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { SectionHeader } from "../components/SectionHeader";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Table } from "../components/ui/Table";
import { Select } from "../components/ui/Select";
import { EmptyState } from "../components/ui/EmptyState";
import { ToastContainer, useToast } from "../components/ui/Toast";
import type { Column } from "../components/ui/Table";

// Skeleton for table rows
const TableSkeleton: React.FC = () => (
  <div className="animate-pulse space-y-2">
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="flex gap-4 px-4 py-3">
        <div className="h-4 w-24 bg-slate-200 rounded" />
        <div className="h-4 w-20 bg-slate-200 rounded" />
        <div className="h-4 w-32 bg-slate-200 rounded" />
        <div className="h-4 w-16 bg-slate-200 rounded" />
        <div className="h-4 w-28 bg-slate-200 rounded" />
        <div className="h-4 w-16 bg-slate-200 rounded" />
        <div className="h-4 w-16 bg-slate-200 rounded" />
        <div className="h-4 w-16 bg-slate-200 rounded" />
      </div>
    ))}
  </div>
);

export const Reports: React.FC = () => {
  const [batchFilter, setBatchFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [exportingPDF, setExportingPDF] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const toast = useToast();

  const { data: bricks = [], isLoading: loadBricks } = useQuery<any[]>({
    queryKey: ["bricks"],
    queryFn: () => api.get("/bricks").then((res) => res.data),
  });

  const { data: batches = [], isLoading: loadBatches } = useQuery<any[]>({
    queryKey: ["batches"],
    queryFn: () => api.get("/batches").then((res) => res.data),
  });

  const loading = loadBricks || loadBatches;

  const filteredBricks = bricks.filter((b) => {
    const matchesBatch = batchFilter === "ALL" || b.batch_id === batchFilter;
    const matchesStatus = statusFilter === "ALL" || b.status === statusFilter;
    return matchesBatch && matchesStatus;
  });

  const handleExportExcel = (isCSV = false) => {
    if (filteredBricks.length === 0) {
      toast.warning("No data", "No data available to export.");
      return;
    }

    setExportingExcel(true);
    setTimeout(() => {
      const workbook = XLSX.utils.book_new();

      const bricksByBatch: { [batchId: string]: { batchName: string; batchCode: string; bricks: any[]; materials: any[] } } = {};
      filteredBricks.forEach((b) => {
        if (!bricksByBatch[b.batch_id]) {
          bricksByBatch[b.batch_id] = {
            batchName: b.batch.batch_name,
            batchCode: b.batch.batch_code || "BATCH",
            bricks: [],
            materials: b.batch.materials || [],
          };
        }
        bricksByBatch[b.batch_id].bricks.push(b);
      });

      if (isCSV) {
        const csvData = filteredBricks.map((b) => ({
          "Brick ID": b.brick_name,
          "Batch": b.batch.batch_name,
          "Casting Date": new Date(b.casting_date).toLocaleDateString(),
          "Composition": b.batch.materials.map((bm: any) => `${bm.material_name} (${bm.weight !== null && bm.weight !== undefined ? bm.weight + "kg" : bm.volume + "L"})`).join(", "),
          "Status": b.status,
          "Length (mm)": b.length || "—",
          "Breadth (mm)": b.breadth || "—",
          "Height (mm)": b.height || "—",
          "Weight (kg)": b.weight || "—",
          "CTM Load (kN)": b.ctmTest?.load || "—",
          "Compressive Strength (MPa)": b.ctmTest?.compressive_strength ? parseFloat(b.ctmTest.compressive_strength.toFixed(2)) : "—",
          "Flexural Load (kN)": b.flexuralTest?.load || "—",
          "Flexural Strength (MPa)": b.flexuralTest?.flexural_strength ? parseFloat(b.flexuralTest.flexural_strength.toFixed(2)) : "—",
          "Water Dry Weight (kg)": b.waterAbsorptionTest?.dry_weight || "—",
          "Water Wet Weight (kg)": b.waterAbsorptionTest?.wet_weight || "—",
          "Water Absorption (%)": b.waterAbsorptionTest?.percentage ? parseFloat(b.waterAbsorptionTest.percentage.toFixed(2)) : "—",
          "Acid CTM Load (kN)": b.acidCuringTest?.load || "—",
          "Acid Strength (MPa)": b.acidCuringTest?.compressive_strength ? parseFloat(b.acidCuringTest.compressive_strength.toFixed(2)) : "—",
          "Remarks": b.remarks || "—"
        }));
        const worksheet = XLSX.utils.json_to_sheet(csvData);
        XLSX.utils.book_append_sheet(workbook, worksheet, "Research Log");
        const filename = `agricks-report-${new Date().toISOString().split("T")[0]}`;
        XLSX.writeFile(workbook, `${filename}.csv`, { bookType: "csv" });
      } else {
        Object.values(bricksByBatch).forEach((group) => {
          const { batchName, batchCode, bricks: batchBricks, materials: batchMaterials } = group;
          const numMats = batchMaterials.length || 1;

          const rows: any[][] = [];
          const headerRow0: string[] = [
            "Brick ID", "Casting Date", "Composition",
            ...Array(numMats - 1).fill(""),
            "Status", "Length (mm)", "Breadth (mm)", "Height (mm)", "Weight (kg)",
            "CTM Load (kN)", "Compressive Strength (MPa)",
            "Flexural Load (kN)", "Flexural Strength (MPa)",
            "Water Dry Weight (kg)", "Water Wet Weight (kg)", "Water Absorption (%)",
            "Acid CTM Load (kN)", "Acid Strength (MPa)", "Remarks"
          ];
          rows.push(headerRow0);

          const headerRow1: string[] = [
            "", "",
            ...batchMaterials.map((bm: any) => `${bm.material_name} (${bm.weight !== null ? bm.weight + "kg" : bm.volume + "L"})`),
            "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""
          ];
          if (batchMaterials.length === 0) headerRow1.splice(2, 0, "No materials specified");
          rows.push(headerRow1);

          batchBricks.forEach((b: any) => {
            const dataRow: any[] = [
              b.brick_name,
              new Date(b.casting_date).toLocaleDateString(),
              ...batchMaterials.map((bm: any) => bm.weight !== null ? bm.weight : bm.volume),
              b.status,
              b.length || "—", b.breadth || "—", b.height || "—", b.weight || "—",
              b.ctmTest?.load || "—",
              b.ctmTest?.compressive_strength ? parseFloat(b.ctmTest.compressive_strength.toFixed(2)) : "—",
              b.flexuralTest?.load || "—",
              b.flexuralTest?.flexural_strength ? parseFloat(b.flexuralTest.flexural_strength.toFixed(2)) : "—",
              b.waterAbsorptionTest?.dry_weight || "—",
              b.waterAbsorptionTest?.wet_weight || "—",
              b.waterAbsorptionTest?.percentage ? parseFloat(b.waterAbsorptionTest.percentage.toFixed(2)) : "—",
              b.acidCuringTest?.load || "—",
              b.acidCuringTest?.compressive_strength ? parseFloat(b.acidCuringTest.compressive_strength.toFixed(2)) : "—",
              b.remarks || "—"
            ];
            if (batchMaterials.length === 0) dataRow.splice(2, 0, "");
            rows.push(dataRow);
          });

          const worksheet = XLSX.utils.aoa_to_sheet(rows);
          const merges: XLSX.Range[] = [
            { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } },
            { s: { r: 0, c: 1 }, e: { r: 1, c: 1 } },
            { s: { r: 0, c: 2 }, e: { r: 0, c: 2 + numMats - 1 } }
          ];
          const startColOfRest = 2 + numMats;
          for (let j = startColOfRest; j < headerRow0.length; j++) {
            merges.push({ s: { r: 0, c: j }, e: { r: 1, c: j } });
          }
          worksheet["!merges"] = merges;
          const cleanName = `${batchCode} - ${batchName}`.substring(0, 30).replace(/[\\\?\*\/\[\]]/g, "");
          XLSX.utils.book_append_sheet(workbook, worksheet, cleanName);
        });

        const filename = `agricks-report-${new Date().toISOString().split("T")[0]}`;
        XLSX.writeFile(workbook, `${filename}.xlsx`);
      }
      setExportingExcel(false);
    }, 100);
  };

  const handleExportPDF = () => {
    const reportElement = document.getElementById("report-canvas");
    if (!reportElement) return;
    setExportingPDF(true);

    html2canvas(reportElement, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff"
    }).then((canvas) => {
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      pdf.save(`agricks-report-${new Date().toISOString().split("T")[0]}.pdf`);
      setExportingPDF(false);
    }).catch(() => {
      setExportingPDF(false);
      toast.error("PDF failed", "Failed to render PDF report");
    });
  };

  const columns: Column<any>[] = [
    { key: "brick_name", header: "Brick Name" },
    {
      key: "batch",
      header: "Batch",
      render: (row: any) => row.batch?.batch_name || "—",
    },
    {
      key: "composition",
      header: "Composition",
      render: (row: any) => (
        <span className="max-w-[150px] truncate block" title={row.batch?.materials?.map((bm: any) => `${bm.material_name} (${bm.weight || bm.volume}${bm.weight ? "kg" : "L"})`).join(", ")}>
          {row.batch?.materials?.map((bm: any) => `${bm.material_name} (${bm.weight || bm.volume}${bm.weight ? "kg" : "L"})`).join(", ")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row: any) => (
        <span className="text-xs uppercase font-semibold text-slate-400">{row.status}</span>
      ),
    },
    {
      key: "dims",
      header: "Dims (L x B x H)",
      render: (row: any) =>
        row.length && row.breadth && row.height
          ? `${row.length}x${row.breadth}x${row.height}`
          : "—",
    },
    {
      key: "ctm",
      header: "CTM (MPa)",
      render: (row: any) => (
        <span className="text-emerald-600 font-semibold">
          {row.ctmTest ? row.ctmTest.compressive_strength.toFixed(2) : "—"}
        </span>
      ),
      align: "right",
    },
    {
      key: "flex",
      header: "Flex (MPa)",
      render: (row: any) => (
        <span className="text-purple-600 font-semibold">
          {row.flexuralTest ? row.flexuralTest.flexural_strength.toFixed(2) : "—"}
        </span>
      ),
      align: "right",
    },
    {
      key: "water",
      header: "H2O (%)",
      render: (row: any) => (
        <span className="text-blue-600 font-semibold">
          {row.waterAbsorptionTest?.percentage ? `${row.waterAbsorptionTest.percentage.toFixed(2)}%` : "—"}
        </span>
      ),
      align: "right",
    },
  ];

  const batchOptions = [
    { value: "ALL", label: "All Batches" },
    ...batches.map((b: any) => ({ value: b.id, label: b.batch_name })),
  ];

  const statusOptions = [
    { value: "ALL", label: "All Statuses" },
    { value: "Created", label: "Created" },
    { value: "Curing", label: "Curing" },
    { value: "Ready for Testing", label: "Ready for Testing" },
    { value: "Measurements Added", label: "Measurements Added" },
    { value: "Water Test Running", label: "Water Test Running" },
    { value: "Completed", label: "Completed" },
  ];

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <SectionHeader
        title="Research Reporting"
        subtitle="Filter laboratory logs, preview datasets, and compile PDF summaries or spreadsheets."
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Download className="h-4 w-4" />}
              onClick={() => handleExportExcel(true)}
            >
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<FileSpreadsheet className="h-4 w-4" />}
              onClick={() => handleExportExcel(false)}
              loading={exportingExcel}
            >
              Excel
            </Button>
            <Button
              size="sm"
              icon={<FileText className="h-4 w-4" />}
              onClick={handleExportPDF}
              loading={exportingPDF}
            >
              Download PDF
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <Card variant="glass" padding="md">
        <div className="flex flex-col sm:flex-row gap-4 items-center">
          <div className="flex items-center gap-1.5">
            <Database className="h-4 w-4 text-slate-500 shrink-0" />
            <Select
              options={batchOptions}
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter className="h-4 w-4 text-slate-500 shrink-0" />
            <Select
              options={statusOptions}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            />
          </div>
          <div className="text-xs text-slate-500 ml-auto">
            <span className="font-semibold text-slate-700">{filteredBricks.length}</span> bricks selected
          </div>
        </div>
      </Card>

      {/* Report preview */}
      <div id="report-canvas" className="space-y-6">
        <Card variant="glass" padding="lg">
          <div className="flex justify-between items-start pb-5 border-b border-slate-200 mb-5">
            <div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest block">Laboratory Specimen Logs</span>
              <h2 className="text-xl font-bold text-slate-800 mt-1">AGRICKS Sustainable Research Summary</h2>
              <p className="text-xs text-slate-500 mt-0.5">Report compiled: {new Date().toLocaleString()}</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400 block font-medium">Specimen Count</span>
              <span className="text-2xl font-bold text-slate-800 block mt-0.5">{filteredBricks.length} Bricks</span>
            </div>
          </div>

          {loading ? (
            <TableSkeleton />
          ) : filteredBricks.length > 0 ? (
            <Table columns={columns} data={filteredBricks} keyExtractor={(item: any) => item.id} />
          ) : (
            <EmptyState
              icon={<Database className="h-8 w-8" />}
              title="No specimens match filters"
              description="Adjust your batch or status filters to find the required specimens."
            />
          )}
        </Card>
      </div>

      <ToastContainer toasts={toast.toasts} onDismiss={toast.dismissToast} />
    </div>
  );
};

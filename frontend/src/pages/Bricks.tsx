import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, API_ORIGIN } from "../hooks/useApi";
import { Link } from "react-router-dom";
import { Search, Filter, Grid3X3, Calendar, Layers, FlaskRound as Flask } from "lucide-react";
import { SectionHeader } from "../components/SectionHeader";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { Badge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";

const statusBadgeVariant: Record<string, "brand" | "success" | "warning" | "info" | "default" | "danger"> = {
  Created: "info",
  Curing: "warning",
  "Ready for Testing": "brand",
  "Measurements Added": "brand",
  "Water Test Running": "warning",
  Completed: "success",
};

// Skeleton card for loading state
const BrickSkeleton: React.FC = () => (
  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse">
    <div className="h-36 bg-slate-200" />
    <div className="p-4 space-y-3">
      <div className="h-4 w-3/4 bg-slate-200 rounded" />
      <div className="space-y-1.5">
        <div className="h-3 w-1/2 bg-slate-200 rounded" />
        <div className="h-3 w-2/3 bg-slate-200 rounded" />
      </div>
      <div className="flex gap-1">
        <div className="h-5 w-16 bg-slate-200 rounded-full" />
        <div className="h-5 w-16 bg-slate-200 rounded-full" />
      </div>
      <div className="flex justify-between pt-3 border-t border-slate-200">
        <div className="h-3 w-12 bg-slate-200 rounded" />
        <div className="flex gap-1.5">
          <div className="h-5 w-10 bg-slate-200 rounded" />
          <div className="h-5 w-10 bg-slate-200 rounded" />
          <div className="h-5 w-10 bg-slate-200 rounded" />
        </div>
      </div>
    </div>
  </div>
);

export const Bricks: React.FC = () => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [materialFilter, setMaterialFilter] = useState("ALL");

  const { data: bricks = [], isLoading: loadBricks } = useQuery<any[]>({
    queryKey: ["bricks"],
    queryFn: () => api.get("/bricks").then((res) => res.data),
  });

  const { data: materials = [], isLoading: loadMats } = useQuery<any[]>({
    queryKey: ["materials"],
    queryFn: () => api.get("/materials").then((res) => res.data),
  });

  const loading = loadBricks || loadMats;

  const filteredBricks = bricks.filter((b) => {
    const searchQuery = search.trim().toLowerCase();
    let matchesSearch = true;
    if (searchQuery) {
      const nameMatch = b.brick_name.toLowerCase().includes(searchQuery);
      const codeMatch = b.batch.batch_code?.toLowerCase() === searchQuery;
      if (searchQuery.length <= 2) {
        matchesSearch = nameMatch || codeMatch;
      } else {
        const batchNameMatch = b.batch.batch_name.toLowerCase().includes(searchQuery);
        matchesSearch = nameMatch || codeMatch || batchNameMatch;
      }
    }

    const selectedMatName = materials.find((m) => m.id === materialFilter)?.name || "";

    const matchesMaterial =
      materialFilter === "ALL" ||
      b.batch.materials.some((bm: any) => {
        const nameMatch = selectedMatName && bm.material_name.trim().toLowerCase().includes(selectedMatName.trim().toLowerCase());
        return bm.material_id === materialFilter || nameMatch;
      });

    let matchesStatus = true;
    if (statusFilter !== "ALL") {
      if (statusFilter === "CREATED") {
        const s = b.status?.toLowerCase() || "created";
        matchesStatus = s === "created";
      } else if (statusFilter === "CURING") {
        matchesStatus = b.status?.toLowerCase() === "curing";
      } else if (statusFilter === "CTM_COMPLETED") {
        matchesStatus = !!b.ctmTest;
      } else if (statusFilter === "WATER_COMPLETED") {
        matchesStatus = !!b.waterAbsorptionTest && b.waterAbsorptionTest.wet_weight !== null;
      } else if (statusFilter === "FLEXURAL_COMPLETED") {
        matchesStatus = !!b.flexuralTest;
      } else if (statusFilter === "ACID_COMPLETED") {
        matchesStatus = !!b.acidCuringTest && b.acidCuringTest.compressive_strength !== null;
      } else if (statusFilter === "COMPLETED") {
        matchesStatus = b.status?.toLowerCase() === "completed";
      } else {
        matchesStatus = b.status === statusFilter;
      }
    }

    return matchesSearch && matchesMaterial && matchesStatus;
  });

  const statusOptions = [
    { value: "ALL", label: "All Statuses" },
    { value: "CREATED", label: "Created" },
    { value: "CURING", label: "Curing Active" },
    { value: "CTM_COMPLETED", label: "CTM Test Completed" },
    { value: "WATER_COMPLETED", label: "Water Absorption Completed" },
    { value: "FLEXURAL_COMPLETED", label: "Flexural Test Completed" },
    { value: "ACID_COMPLETED", label: "Acid Curing Completed" },
    { value: "COMPLETED", label: "Completed Experiments" },
  ];

  const materialOptions = [
    { value: "ALL", label: "All Materials" },
    ...materials.map((m: any) => ({ value: m.id, label: m.name })),
  ];

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <SectionHeader
        title="Experimental Bricks"
        subtitle="Track individual brick lifecycles, dimensions, physical test dates, and quality statuses."
      />

      {/* Filters */}
      <Card variant="glass" padding="md">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="w-full md:max-w-xs">
            <Input
              placeholder="Search by ID or Batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <div className="flex items-center gap-1.5 w-full sm:w-auto">
              <Filter className="h-4 w-4 text-slate-500 shrink-0" />
              <Select
                options={statusOptions}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full sm:w-auto"
              />
            </div>
            <Select
              options={materialOptions}
              value={materialFilter}
              onChange={(e) => setMaterialFilter(e.target.value)}
              className="w-full sm:w-auto"
            />
          </div>
        </div>
      </Card>

      {/* Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <BrickSkeleton key={i} />
          ))}
        </div>
      ) : filteredBricks.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredBricks.map((b) => (
            <Link
              key={b.id}
              to={`/bricks/${b.id}`}
              className="group block"
            >
              <Card hover padding="none" className="overflow-hidden h-full">
                {/* Image */}
                <div className="h-36 bg-slate-100 border-b border-slate-200 flex items-center justify-center relative overflow-hidden">
                  {b.image ? (
                    <img
                      src={b.image.startsWith("/") ? `${API_ORIGIN}${b.image}` : b.image}
                      alt={b.brick_name}
                      className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-700 group-hover:text-slate-600 transition-colors">
                      <Grid3X3 className="h-8 w-8" />
                      <span className="text-[10px] font-semibold uppercase tracking-wider">No Photo</span>
                    </div>
                  )}

                  {/* Status float */}
                  <div className="absolute top-2.5 right-2.5">
                    <Badge variant={statusBadgeVariant[b.status] || "default"} size="sm">
                      {b.status}
                    </Badge>
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 space-y-3">
                  <div className="space-y-1.5">
                    <h3 className="font-bold text-sm text-slate-900 tracking-tight group-hover:text-blue-600 transition-colors">
                      {b.brick_name}
                    </h3>
                    <div className="flex flex-col gap-0.5 text-[11px] text-slate-500 font-medium">
                      <span className="flex items-center gap-1">
                        <Layers className="h-3 w-3 text-slate-500" />
                        Batch: {b.batch.batch_name}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-slate-500" />
                        Casted: {new Date(b.casting_date).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Composition pills */}
                    <div className="flex flex-wrap gap-1 pt-1.5">
                      {b.batch.materials.map((bm: any) => (
                        <Badge key={bm.id} variant="outline" size="sm">
                          {bm.material_name}: {bm.weight}g
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Test progress indicators */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-[10px] font-semibold text-slate-500">
                    <span className="uppercase tracking-wider">Tests</span>
                    <div className="flex gap-1.5">
                      <span
                        className={`flex items-center justify-center h-5 px-1.5 rounded border transition-colors 
                          ${b.ctmTest
                            ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                            : "bg-slate-50 text-slate-500 border-slate-200"}`}
                        title={b.ctmTest ? `CTM: ${b.ctmTest.compressive_strength.toFixed(1)} MPa` : "CTM Test Pending"}
                      >
                        CTM
                      </span>
                      <span
                        className={`flex items-center justify-center h-5 px-1.5 rounded border transition-colors 
                          ${b.flexuralTest
                            ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                            : "bg-slate-50 text-slate-500 border-slate-200"}`}
                        title={b.flexuralTest ? `Flexural: ${b.flexuralTest.flexural_strength.toFixed(1)} MPa` : "Flexural Pending"}
                      >
                        FLEX
                      </span>
                      <span
                        className={`flex items-center justify-center h-5 px-1.5 rounded border transition-colors 
                          ${b.waterAbsorptionTest && b.waterAbsorptionTest.wet_weight !== null
                            ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                            : b.waterAbsorptionTest
                              ? "bg-amber-50 text-amber-600 border-amber-200"
                              : "bg-slate-50 text-slate-500 border-slate-200"}`}
                        title={b.waterAbsorptionTest && b.waterAbsorptionTest.wet_weight !== null ? `Water Abs: ${b.waterAbsorptionTest.percentage?.toFixed(1)}%` : "Water Test Pending"}
                      >
                        H2O
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card padding="lg">
          <EmptyState
            icon={<Flask className="h-8 w-8" />}
            title="No matching bricks found"
            description="Adjust your search keywords or quick-status filters to find the required bricks."
          />
        </Card>
      )}
    </div>
  );
};

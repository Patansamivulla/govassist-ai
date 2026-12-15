import React from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { Close } from "@mui/icons-material";
import { SchemeDetail } from "../../types";

interface Props {
  open: boolean;
  schemes: SchemeDetail[];
  onClose: () => void;
}

export const SchemeComparisonModal: React.FC<Props> = ({ open, schemes, onClose }) => {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Typography variant="h6" fontWeight={700}>
          Side-by-Side Government Scheme Comparison ({schemes.length})
        </Typography>
        <IconButton onClick={onClose}>
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Attribute</TableCell>
              {schemes.map((s) => (
                <TableCell key={s.id} sx={{ fontWeight: 700 }}>
                  {s.scheme_name}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>Jurisdiction</TableCell>
              {schemes.map((s) => (
                <TableCell key={s.id}>{s.state_ut_name || s.jurisdiction_level}</TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell>Category</TableCell>
              {schemes.map((s) => (
                <TableCell key={s.id}>{s.category_name}</TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell>Benefits</TableCell>
              {schemes.map((s) => (
                <TableCell key={s.id}>{s.benefits_summary}</TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell>Application Mode</TableCell>
              {schemes.map((s) => (
                <TableCell key={s.id}>{s.application_mode}</TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell>Eligibility Summary</TableCell>
              {schemes.map((s) => (
                <TableCell key={s.id}>{s.eligibility_rule?.eligibility_summary || "See official source"}</TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell>Required Documents</TableCell>
              {schemes.map((s) => (
                <TableCell key={s.id}>{s.required_documents.map((d) => d.document_name).join(", ")}</TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell>Official Source</TableCell>
              {schemes.map((s) => (
                <TableCell key={s.id}>
                  <Link href={s.official_source_url} target="_blank" rel="noopener noreferrer">
                    Verified Link
                  </Link>
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </DialogContent>
    </Dialog>
  );
};

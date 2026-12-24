import { useState } from 'react';
import './RemsInterface.css';
import { FhirResource } from 'fhir/r4';
import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';

interface ResourceEntryProps {
  resource: FhirResource;
}

export default function ResourceEntry({ resource }: ResourceEntryProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const theme = useTheme();
  const isXs = useMediaQuery(theme.breakpoints.down('sm'));
  const space = isXs ? '  ' : '\t';

  return (
    <div>
      <button
        type="button"
        className="resource-entry"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(expanded => !expanded)}
      >
        {resource.resourceType}
      </button>
      {isExpanded && (
        <Box sx={{ whiteSpace: 'pre-wrap', wordWrap: 'break-word', p: 2 }} className="details">
          <Typography component="p" fontFamily="Monospace" sx={{ fontSize: { xs: 10, sm: 14 } }}>
            {JSON.stringify(resource, null, space)}
          </Typography>
        </Box>
      )}
    </div>
  );
}

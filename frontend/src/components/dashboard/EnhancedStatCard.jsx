import React from 'react';
import { Box, Typography, IconButton, LinearProgress, Paper } from '@mui/material';
import { TrendingUp, TrendingDown } from '@mui/icons-material';
import { alpha, styled } from '@mui/material/styles';
import AnimatedCounter from '../ui/AnimatedCounter';
import GlassCard from '../ui/GlassCard';

const StyledStatCard = styled(GlassCard)(({ theme, cardcolor }) => ({
  padding: theme.spacing(2.5),
  height: '100%',
  minHeight: 160,
  // Ponsel: kartu ringkas agar empat statistik muat tanpa memenuhi layar.
  [theme.breakpoints.down('sm')]: {
    padding: theme.spacing(1.75),
    minHeight: 0,
    borderRadius: 16,
  },
  position: 'relative',
  overflow: 'hidden',
  background: `linear-gradient(135deg, 
    ${alpha(cardcolor, 0.05)} 0%, 
    ${alpha(cardcolor, 0.02)} 100%)`,
  border: `1px solid ${alpha(cardcolor, 0.1)}`,
  
  // Animated background pattern
  '&::after': {
    content: '""',
    position: 'absolute',
    top: -50,
    right: -50,
    width: 100,
    height: 100,
    borderRadius: '50%',
    background: `radial-gradient(circle, ${alpha(cardcolor, 0.1)} 0%, transparent 70%)`,
    animation: 'float 6s ease-in-out infinite',
  },
  
  '@keyframes float': {
    '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
    '50%': { transform: 'translateY(-20px) rotate(180deg)' },
  },
}));

const IconContainer = styled(Box)(({ theme, cardcolor }) => ({
  width: 64,
  height: 64,
  borderRadius: 16,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: `linear-gradient(135deg, ${cardcolor}, ${alpha(cardcolor, 0.8)})`,
  boxShadow: `0 8px 24px ${alpha(cardcolor, 0.3)}`,
  color: 'white',
  marginBottom: theme.spacing(2),
  transition: 'all 0.3s ease',
  flexShrink: 0,
  [theme.breakpoints.down('sm')]: {
    width: 40,
    height: 40,
    borderRadius: 12,
    marginBottom: 0,
    boxShadow: `0 4px 12px ${alpha(cardcolor, 0.25)}`,
    '& .MuiSvgIcon-root': { fontSize: 22 },
  },
  
  '&:hover': {
    transform: 'scale(1.1) rotate(5deg)',
    boxShadow: `0 12px 32px ${alpha(cardcolor, 0.4)}`,
  },
}));

const EnhancedStatCard = React.memo(({ 
  title, 
  value, 
  icon, 
  color = '#2E7D32', 
  trend, 
  trendValue, 
  showProgress = false, 
  progressValue = 0,
  subtitle,
  prefix = '',
  suffix = '',
  animateValue = true
}) => {
  const isPositiveTrend = trend === 'up';
  
  return (
    <StyledStatCard variant="glass" cardcolor={color}>
      <Box sx={{ position: 'relative', zIndex: 1, height: '100%', display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: { xs: 1, sm: 2 }, mb: { xs: 0.5, sm: 2 } }}>
          <Box sx={{ flex: 1, pr: { xs: 0, sm: 1 }, minWidth: 0 }}>
            <Typography 
              variant="body2" 
              color="text.secondary" 
              sx={{ 
                mb: { xs: 0.5, sm: 1 }, 
                fontWeight: { xs: 600, sm: 500 },
                fontSize: { xs: '0.68rem', sm: '0.875rem' },
                lineHeight: { xs: 1.3, sm: 1.43 },
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}
            >
              {title}
            </Typography>
            
            {animateValue ? (
              <AnimatedCounter
                end={typeof value === 'number' ? value : parseInt(value) || 0}
                prefix={prefix}
                suffix={suffix}
                variant="h3"
                fontWeight={800}
                sx={{ 
                  color: color,
                  letterSpacing: '-0.02em',
                  fontSize: { xs: '1.75rem', sm: '2.5rem' },
                  lineHeight: 1.1
                }}
              />
            ) : (
              <Typography 
                variant="h3" 
                fontWeight={800} 
                sx={{ 
                  color: color,
                  letterSpacing: '-0.02em',
                  fontSize: { xs: '1.75rem', sm: '2.5rem' },
                  lineHeight: 1.1
                }}
              >
                {prefix}{value}{suffix}
              </Typography>
            )}
          </Box>
          
          <IconContainer cardcolor={color}>
            {React.cloneElement(icon, { sx: { fontSize: 28 } })}
          </IconContainer>
        </Box>

        <Box sx={{ mt: 'auto' }}>
          {showProgress && (
            <Box sx={{ mb: { xs: 0, sm: 2 }, mt: { xs: 1, sm: 0 } }}>
              <LinearProgress 
                variant="determinate" 
                value={progressValue}
                sx={{ 
                  height: { xs: 6, sm: 8 }, 
                  borderRadius: 4,
                  bgcolor: alpha(color, 0.1),
                  '& .MuiLinearProgress-bar': {
                    bgcolor: color,
                    borderRadius: 4,
                    background: `linear-gradient(90deg, ${color}, ${alpha(color, 0.8)})`,
                  }
                }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                {Math.round(progressValue)}% selesai
              </Typography>
            </Box>
          )}

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {trendValue && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                {isPositiveTrend ? (
                  <TrendingUp fontSize="small" sx={{ color: '#4CAF50' }} />
                ) : (
                  <TrendingDown fontSize="small" sx={{ color: '#F44336' }} />
                )}
                <Typography 
                  variant="body2" 
                  sx={{ 
                    color: isPositiveTrend ? '#4CAF50' : '#F44336',
                    fontWeight: 600,
                    fontSize: '0.875rem'
                  }}
                >
                  {trendValue}
                </Typography>
              </Box>
            )}
            
            {subtitle && (
              <Typography 
                variant="caption" 
                color="text.secondary" 
                sx={{ 
                  fontWeight: 500,
                  fontSize: '0.75rem'
                }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>
    </StyledStatCard>
  );
});

export default EnhancedStatCard;
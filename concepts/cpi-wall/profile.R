# Run from the museum root. The frozen series is already a 12-month percent change.
library(ggplot2)
s <- jsonlite::read_json("public/history.json", simplifyVector = TRUE)$CPIAUCNS
d <- data.frame(year = s$start + (seq_along(s$values)-1)/12, rate = s$values)
d <- subset(d, year >= 1965 & year < 2025)
stopifnot(nrow(d)==720, !anyNA(d))
p <- ggplot(d, aes(year, rate)) +
  geom_hline(yintercept=0, colour="#8b95a0") +
  geom_line(colour="#0f5c66", linewidth=1.15) +
  scale_x_continuous(breaks=c(1965,1974,1980,1990,2000,2010,2022), expand=expansion(mult=.01)) +
  labs(title="U.S. inflation, 1965–2024", x=NULL, y="12-month change in CPI-U (%)",
       caption="BLS via FRED  ·  CPIAUCNS  ·  Monthly, not seasonally adjusted  ·  December 12, 2026 vintage") +
  theme_minimal(base_size=13) + theme(panel.grid.minor=element_blank(), panel.grid.major.x=element_blank(),plot.title=element_text(face="bold"))
ggsave("concepts/cpi-wall/profile.png",p,width=12,height=5.6,dpi=100,bg="white")

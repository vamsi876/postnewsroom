def lum(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def ratio(a,b):
    la,lb=lum(a),lum(b); hi,lo=max(la,lb),min(la,lb); return (hi+0.05)/(lo+0.05)
def grade(r): return "AAA" if r>=7 else "AA" if r>=4.5 else "AA Large" if r>=3 else "Fail"
if __name__=="__main__":
    P={"ink":"#12141C","paper":"#F6F1E7","white":"#FFFFFF","signal":"#FF5A28","signal_d":"#D63F12","signal_dd":"#B8330D","live":"#1FA971","live_d":"#0F7A52","live_dk":"#4ADE9C","press":"#3B6CF6","press_d":"#2447C9","slate":"#6B7185","ink3":"#454B5E","amber":"#FFC53D","danger":"#D92D3A"}
    pairs=[("ink","paper"),("ink","white"),("paper","ink"),("signal","ink"),("signal","paper"),("signal_d","paper"),("signal_dd","paper"),("ink","signal"),("white","signal"),("white","signal_d"),("live_d","paper"),("live","paper"),("live_dk","ink"),("white","live_d"),("press_d","paper"),("white","press"),("white","press_d"),("slate","paper"),("ink3","paper"),("ink","amber"),("danger","paper"),("white","danger")]
    for a,b in pairs:
        r=ratio(P[a],P[b]); print(f"{a:10s} on {b:8s} {r:5.2f} {grade(r)}")

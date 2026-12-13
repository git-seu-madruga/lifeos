package app.lifeos.capture;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.*;
import android.os.Bundle;
import android.text.*;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

public final class FinanceActivity extends Activity {
    private Store store;
    private String owner,flow="out",category="",replacement;
    private LocalDate date=LocalDate.now();
    private JSONArray categories=new JSONArray();
    private Button income,expense,choose,day,save;
    private EditText amount,notes;
    private TextView status;
    private boolean saving,categoryAvailable;
    private final SharedPreferences.OnSharedPreferenceChangeListener changed=(prefs,key)->{
        if(("categories:"+owner).equals(key)&&!isFinishing()&&!isDestroyed())loadCategories();
    };
    private final ConnectivityManager.NetworkCallback connection=new ConnectivityManager.NetworkCallback(){
        @Override public void onAvailable(Network network){
            runOnUiThread(()->{if(connectedOnce&&!isFinishing()&&!isDestroyed()&&save!=null)refresh();connectedOnce=true;});
        }
    };
    private ConnectivityManager manager;
    private boolean connectedOnce;
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private GradientDrawable box(String color){
        GradientDrawable d=new GradientDrawable();d.setColor(Color.parseColor(color));d.setCornerRadius(dp(12));return d;
    }
    private TextView label(String text,int size){
        TextView v=new TextView(this);v.setText(text);v.setTextSize(size);v.setTextColor(Color.parseColor("#CBD7E8"));return v;
    }
    private Button button(String title,Runnable action){
        Button v=new Button(this);v.setAllCaps(false);v.setText(title);v.setTextColor(Color.WHITE);
        v.setTextSize(15);v.setBackground(box("#0D1727"));v.setPadding(dp(8),dp(6),dp(8),dp(6));
        v.setOnClickListener(view->action.run());return v;
    }
    private void add(LinearLayout panel,View child,int margin){
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(margin);panel.addView(child,p);
    }
    private LinearLayout row(View left,View right){
        LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);
        row.addView(left,new LinearLayout.LayoutParams(0,-2,1));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,-2,1);p.leftMargin=dp(8);row.addView(right,p);return row;
    }
    private EditText field(int type){
        EditText v=new EditText(this);v.setInputType(type);v.setTextColor(Color.WHITE);v.setTextSize(16);
        v.setBackground(box("#0D1727"));v.setPadding(dp(10),dp(10),dp(10),dp(10));v.setMinHeight(dp(48));return v;
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);store=new Store(this);
        try{
            if(!store.financeEnabled()){
                message("Conecte o Captura e autorize Finanças.");
                startActivity(new Intent(this,CaptureActivity.class));finish();return;
            }
            owner=store.user();
            JSONObject review=store.review(owner);
            if(state!=null&&owner.equals(state.getString("owner")))review=new JSONObject(state.getString("fields"));
            if(review!=null){
                replacement=review.optString("id",null);flow=review.getString("flow");
                date=LocalDate.parse(review.getString("date"));category=review.optString("category");
            }
            LinearLayout panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);
            panel.setPadding(dp(18),dp(10),dp(18),dp(18));panel.setBackground(box("#142033"));
            LinearLayout head=new LinearLayout(this);head.setGravity(Gravity.CENTER_VERTICAL);
            head.addView(label(replacement==null?"Novo lançamento":"Revisar lançamento",20),new LinearLayout.LayoutParams(0,-2,1));
            Button close=button("×",this::finish);close.setTextSize(24);close.setContentDescription("Fechar");close.setBackgroundColor(Color.TRANSPARENT);
            head.addView(close,new LinearLayout.LayoutParams(dp(48),dp(48)));add(panel,head,0);
            if(replacement!=null)add(panel,label("Categoria indisponível. Selecione outra para reenviar.",14),4);
            income=button("Entrada",()->selectFlow("in"));expense=button("Saída",()->selectFlow("out"));
            add(panel,row(income,expense),10);
            add(panel,label("Categoria",14),14);choose=button("",this::chooseCategory);choose.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
            add(panel,choose,5);status=label("",12);status.setOnClickListener(v->refresh());add(panel,status,5);
            add(panel,row(label("Data",14),label("Valor (R$)",14)),12);
            day=button("",()->new DatePickerDialog(this,(picker,y,m,d)->{date=LocalDate.of(y,m+1,d);showDate();},
                date.getYear(),date.getMonthValue()-1,date.getDayOfMonth()).show());
            showDate();
            amount=field(InputType.TYPE_CLASS_TEXT);amount.setRawInputType(InputType.TYPE_CLASS_NUMBER);amount.setHint("0,00");amount.setSingleLine(true);
            amount.addTextChangedListener(new TextWatcher(){
                boolean formatting;
                String previous="";
                public void beforeTextChanged(CharSequence s,int start,int count,int after){}
                public void onTextChanged(CharSequence s,int start,int before,int count){}
                public void afterTextChanged(Editable s){
                    if(formatting)return;
                    formatting=true;
                    long cents=CaptureAmount.cents(s.toString());
                    if(cents>1000000000000L)message("O valor excede o limite permitido.");
                    String value=cents>1000000000000L?previous:CaptureAmount.format(cents);
                    previous=value;
                    amount.setText(value);amount.setSelection(amount.length());formatting=false;
                }
            });
            add(panel,row(day,amount),5);
            add(panel,label("Comentário (opcional)",14),14);
            notes=field(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_MULTI_LINE|InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
            notes.setMinLines(2);notes.setMaxLines(5);notes.setFilters(new InputFilter[]{new InputFilter.LengthFilter(10000)});
            add(panel,notes,5);
            if(review!=null){amount.setText(String.valueOf(review.getLong("amount")));notes.setText(review.optString("notes"));}
            save=button("Salvar lançamento",this::submit);save.setBackground(box("#216CC7"));add(panel,save,16);
            ScrollView scroll=new ScrollView(this);scroll.addView(panel);setContentView(scroll);
            getWindow().setLayout(Math.min(dp(460),(int)(getResources().getDisplayMetrics().widthPixels*.94)),-2);
            getSharedPreferences("capture",MODE_PRIVATE).registerOnSharedPreferenceChangeListener(changed);
            selectFlow(flow);loadCategories();refresh();
            manager=getSystemService(ConnectivityManager.class);manager.registerDefaultNetworkCallback(connection);
        }catch(Exception e){message("Não foi possível abrir o lançamento. Confira o Captura.");finish();}
    }
    private void refresh(){
        try{
            store.put("refreshCategories","1");
            status.setText(categories.length()==0?"Aguardando conexão para buscar categorias…":"Usando lista salva até sincronizar.");
            SyncWorker.retryNow(this);
        }catch(Exception e){message("Falha ao solicitar atualização.");}
    }
    private void loadCategories(){
        try{
            String value=store.get("categories:"+owner);
            categories=value.isEmpty()?new JSONArray():new JSONArray(value);
            status.setText("Categorias sincronizadas");
            displayCategory();
        }catch(Exception e){status.setText("Toque para atualizar as categorias.");}
    }
    private void showDate(){day.setText(date.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")));}
    private void selectFlow(String next){
        if(!flow.equals(next))category="";
        flow=next;
        income.setBackground(box(flow.equals("in")?"#19744E":"#0D1727"));
        expense.setBackground(box(flow.equals("out")?"#A93847":"#0D1727"));
        income.setSelected(flow.equals("in"));expense.setSelected(flow.equals("out"));displayCategory();
    }
    private void displayCategory(){
        categoryAvailable=false;
        for(int i=0;i<categories.length();i++){
            JSONObject c=categories.optJSONObject(i);
            if(c!=null&&flow.equals(c.optString("flow"))&&category.equals(c.optString("id"))){
                categoryAvailable=true;choose.setText(c.optString("name")+"  ▾");return;
            }
        }
        choose.setText("Selecionar categoria  ▾");
        if(!category.isEmpty())status.setText("Categoria alterada. Selecione novamente.");
    }
    private void chooseCategory(){
        List<String> names=new ArrayList<>(),ids=new ArrayList<>();
        for(int i=0;i<categories.length();i++){
            JSONObject c=categories.optJSONObject(i);
            if(c!=null&&flow.equals(c.optString("flow"))){names.add(c.optString("name"));ids.add(c.optString("id"));}
        }
        if(names.isEmpty()){message("Nenhuma categoria disponível. Confira a conexão e o cadastro no LifeOS.");refresh();return;}
        new AlertDialog.Builder(this).setTitle("Categoria").setItems(names.toArray(new String[0]),(dialog,index)->{
            category=ids.get(index);displayCategory();if(categoryAvailable)status.setText("");
        }).show();
    }
    private JSONObject fields() throws Exception{
        long cents=CaptureAmount.cents(amount.getText().toString());
        return new JSONObject().put("flow",flow).put("category",category).put("date",date.toString())
            .put("amount",cents).put("notes",notes.getText().toString());
    }
    private void submit(){
        if(saving)return;
        try{
            JSONObject data=fields();
            if(!categoryAvailable){message("Selecione uma categoria válida.");return;}
            if(data.getLong("amount")<1||data.getLong("amount")>1000000000000L){message("Informe um valor válido e positivo.");return;}
            saving=true;store.enqueueFinance(data,owner,replacement);
        }catch(Exception e){saving=false;message("Confira a conta e o armazenamento. Lançamento não guardado.");return;}
        SyncWorker.retryNow(this);CaptureWidget.updateAll(this);
        message("Guardado no aparelho para sincronização.");finish();
    }
    private void message(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    @Override protected void onSaveInstanceState(Bundle state){
        try{state.putString("fields",fields().put("id",replacement).toString());state.putString("owner",owner);}catch(Exception ignored){}
        super.onSaveInstanceState(state);
    }
    @Override protected void onDestroy(){
        if(manager!=null)try{manager.unregisterNetworkCallback(connection);}catch(Exception ignored){}
        getSharedPreferences("capture",MODE_PRIVATE).unregisterOnSharedPreferenceChangeListener(changed);
        store.close();super.onDestroy();
    }
}
